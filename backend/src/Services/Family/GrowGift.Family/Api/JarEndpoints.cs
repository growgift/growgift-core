using System.Security.Claims;
using GrowGift.Family.Domain;
using GrowGift.Family.Infrastructure.Persistence;
using GrowGift.SharedKernel.Domain;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace GrowGift.Family.Api;

/// <summary>
/// What each jar buys, and the jar side of buying: Brokerage places the orders, Family takes the money out of the
/// jars first and puts back only what definitely wasn't ordered.
/// </summary>
public static class JarEndpoints
{
    public sealed record ChoiceRequest(JarKind Jar, string? Symbol);
    public sealed record ReserveRequest(Guid BatchId, Guid? GoalId = null);
    public sealed record OutcomeRequest(Guid Id, string State, string? OrderRef);

    private static IResult Problem(int status, string code, string message) =>
        Results.Json(new { error = new { code, message } }, statusCode: status);

    private static object Line(JarInvestment i) =>
        new { id = i.Id, jar = i.Jar.ToString(), symbol = i.Symbol, amountAud = i.AmountAud, state = i.State, createdAtUtc = i.CreatedAtUtc };

    /// <summary>The jar part of a child's details, for the parent's and the child's pages.</summary>
    internal static object Jars(ChildWallet wallet) => new
    {
        shares = wallet.BalanceOf(JarKind.Shares).Amount,
        indices = wallet.BalanceOf(JarKind.Indices).Amount,
        etfs = wallet.BalanceOf(JarKind.Etfs).Amount,
        currency = wallet.Currency
    };

    internal static object Choices(IEnumerable<JarChoice> choices) =>
        choices.Select(c => new { jar = c.Jar.ToString(), symbol = c.Symbol, name = JarCatalog.Find(c.Jar, c.Symbol)?.Name ?? c.Symbol });

    internal static object History(IEnumerable<JarInvestment> rows) =>
        rows.OrderByDescending(i => i.CreatedAtUtc).Take(15).Select(Line);

    /// <summary>Runs one change to a child's jars at a time, so the same money can't be spent twice.</summary>
    internal static Task<T> OneAtATime<T>(FamilyDbContext db, Guid childId, Func<Task<T>> work, CancellationToken ct) =>
        db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            db.ChangeTracker.Clear();
            await using var transaction = await db.Database.BeginTransactionAsync(ct);
            await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({childId.ToString()}))", ct);
            var result = await work();
            await transaction.CommitAsync(ct);
            return result;
        });

    /// <summary>The account holder's own jars are opened the first time they set something up.</summary>
    internal static async Task EnsureOwnWallet(FamilyDbContext db, Guid userId, CancellationToken ct)
    {
        if (!await db.Wallets.AnyAsync(w => w.ChildId == userId, ct)) db.Wallets.Add(ChildWallet.Open(userId));
    }

    public static void Map(WebApplication app)
    {
        var v1 = app.MapGroup("/api/v1");

        v1.MapGet("/children/jar-options", () => Results.Ok(new
        {
            minTotal = JarInvesting.MinTotalAud,
            jars = Enum.GetValues<JarKind>().Select(j => new { jar = j.ToString(), options = JarCatalog.For(j) })
        })).RequireAuthorization("ChildReadOnly");

        v1.MapPut("/children/{childId:guid}/jar-choices", async (Guid childId, [FromBody] ChoiceRequest body,
            ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) =>
        {
            var callerId = Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
            // A parent's own jars are keyed by their user id; a child's by the child's.
            if (childId != callerId && !await db.Children.AnyAsync(c => c.Id == childId && c.ParentUserId == callerId, ct))
                return Problem(404, "child.not_found", "That child isn't in your family.");
            if (JarCatalog.Find(body.Jar, body.Symbol) is not { } option)
                return Problem(400, "jar.unknown_choice", "Pick one of the listed options for that jar.");

            var choice = await db.JarChoices.FirstOrDefaultAsync(c => c.ChildId == childId && c.Jar == body.Jar, ct);
            if (choice is null) db.JarChoices.Add(JarChoice.Create(childId, body.Jar, option.Symbol));
            else choice.Change(option.Symbol);
            if (childId == callerId) await EnsureOwnWallet(db, callerId, ct);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        }).RequireAuthorization("Parent");

        // The account holder's own automatic investing: the same three jars the children have.
        v1.MapGet("/me/jars", async (ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) =>
        {
            var callerId = Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var wallet = await db.Wallets.Include("_ledger").FirstOrDefaultAsync(w => w.ChildId == callerId, ct)
                         ?? ChildWallet.Open(callerId);
            return Results.Ok(new
            {
                id = callerId,
                jars = Jars(wallet),
                jarChoices = Choices(await db.JarChoices.AsNoTracking().Where(c => c.ChildId == callerId).ToListAsync(ct)),
                goals = GoalEndpoints.Goals(await db.JarGoals.AsNoTracking().Where(g => g.ChildId == callerId).ToListAsync(ct)),
                investments = History(await db.JarInvestments.AsNoTracking().Where(i => i.ChildId == callerId).ToListAsync(ct))
            });
        }).RequireAuthorization("Parent");

        // Service-to-service (the Gateway refuses /internal/). Takes the money out of the jars for one batch of orders.
        v1.MapPost("/internal/v1/children/{childId:guid}/jar-investments", async (Guid childId, Guid userId,
            [FromBody] ReserveRequest body, FamilyDbContext db, CancellationToken ct) =>
        {
            var child = await db.Children.AsNoTracking().FirstOrDefaultAsync(c => c.Id == childId && c.ParentUserId == userId, ct);
            if (child is null && childId != userId) return Problem(404, "child.not_found", "That child isn't in your family.");
            var name = child?.DisplayName ?? "you";

            return await OneAtATime(db, childId, async () =>
            {
                // The same request again: report what it already did, and take nothing more.
                var earlier = await db.JarInvestments.Where(i => i.BatchId == body.BatchId).ToListAsync(ct);
                if (earlier.Count > 0)
                    return earlier.Any(i => i.ChildId != childId)
                        ? Problem(409, "jar.batch_reused", "Please try that again.")
                        : Results.Ok(new { replay = true, childName = name, items = earlier.Select(Line) });

                var wallet = await db.Wallets.Include("_ledger").FirstOrDefaultAsync(w => w.ChildId == childId, ct)
                             ?? ChildWallet.Open(childId);
                var rows = new List<JarInvestment>();
                if (body.GoalId is { } goalId)
                {
                    var goal = await db.GoalJars.FirstOrDefaultAsync(g => g.Id == goalId && g.ChildId == childId, ct);
                    if (goal is null) return Problem(404, "goal.not_found", "That goal isn't there any more.");
                    var planned = JarInvesting.PlanGoal(goal);
                    if (planned.IsFailure) return Problem(422, planned.Error.Code, planned.Error.Message);
                    var row = JarInvestment.Start(body.BatchId, childId, planned.Value.Jar, planned.Value.Symbol, planned.Value.AmountAud, goalId);
                    goal.Take(planned.Value.AmountAud);
                    db.JarInvestments.Add(row);
                    rows.Add(row);
                }
                else
                {
                    var choices = await db.JarChoices.AsNoTracking().Where(c => c.ChildId == childId).ToListAsync(ct);
                    var plan = JarInvesting.Plan(wallet, choices);
                    if (plan.IsFailure) return Problem(422, plan.Error.Code, plan.Error.Message);
                    foreach (var line in plan.Value)
                    {
                        var row = JarInvestment.Start(body.BatchId, childId, line.Jar, line.Symbol, line.AmountAud);
                        wallet.Withdraw(line.Jar, Money.Of(line.AmountAud, wallet.Currency), $"invest:{row.Id}");
                        db.JarInvestments.Add(row);
                        rows.Add(row);
                    }
                }
                await db.SaveChangesAsync(ct);
                return Results.Ok(new { replay = false, childName = name, items = rows.Select(Line) });
            }, ct);
        });

        v1.MapPost("/internal/v1/children/{childId:guid}/jar-investments/{batchId:guid}/results", async (Guid childId, Guid batchId,
            [FromBody] List<OutcomeRequest> outcomes, FamilyDbContext db, CancellationToken ct) =>
            await OneAtATime(db, childId, async () =>
            {
                var rows = await db.JarInvestments.Where(i => i.BatchId == batchId && i.ChildId == childId).ToListAsync(ct);
                if (rows.Count == 0) return Results.NotFound();
                var wallet = await db.Wallets.Include("_ledger").FirstAsync(w => w.ChildId == childId, ct);
                foreach (var row in rows)
                {
                    var outcome = outcomes.FirstOrDefault(o => o.Id == row.Id);
                    if (outcome is null || !row.Settle(outcome.State, outcome.OrderRef)) continue;
                    // Back where it came from; to the jar if that goal has been deleted since.
                    var goal = row.GoalId is { } id ? await db.GoalJars.FirstOrDefaultAsync(g => g.Id == id, ct) : null;
                    if (goal is not null) goal.Add(row.AmountAud);
                    else wallet.Return(row.Jar, Money.Of(row.AmountAud, wallet.Currency), $"return:{row.Id}");
                }
                await db.SaveChangesAsync(ct);
                return Results.NoContent();
            }, ct));
    }
}
