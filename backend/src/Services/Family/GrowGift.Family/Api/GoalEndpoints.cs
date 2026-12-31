using System.Security.Claims;
using System.Text.RegularExpressions;
using GrowGift.Family.Domain;
using GrowGift.Family.Infrastructure.Persistence;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace GrowGift.Family.Api;

/// <summary>Jar goals (set by a parent, seen by the child) and the child's lesson progress.</summary>
public static partial class GoalEndpoints
{
    public sealed record GoalRequest(string? Name, decimal? TargetAud, decimal WeeklyAud);

    [GeneratedRegex("^[a-z0-9-]{1,40}$")]
    private static partial Regex LessonIdShape();

    private static IResult Problem(int status, string code, string message) =>
        Results.Json(new { error = new { code, message } }, statusCode: status);

    private static Guid Caller(ClaimsPrincipal user) => Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);

    /// <summary>
    /// Whether these jars are the caller's business: their own, or those of a child who is the caller or in their family.
    /// </summary>
    private static async Task<bool> Visible(Guid childId, ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct)
    {
        var caller = Caller(user);
        if (childId == caller) return true;
        var child = await db.Children.AsNoTracking().FirstOrDefaultAsync(c => c.Id == childId, ct);
        if (child is null) return false;
        if (child.ChildLoginUserId == caller || child.FamilyId == caller) return true;
        return await db.Partners.AnyAsync(p => p.UserId == caller && p.FamilyId == child.FamilyId, ct);
    }

    internal static object Goals(IEnumerable<JarGoal> goals) => goals.Select(g => new
    {
        jar = g.Jar.ToString(),
        name = g.Name,
        targetAud = g.TargetAud,
        weeklyAud = g.WeeklyAud,
        nextWeeklyDate = g.NextWeeklyDate,
        photoVersion = g.PhotoAtUtc?.ToUnixTimeMilliseconds()
    });

    public sealed record GoalJarRequest(string? Name, JarKind Jar, string? Symbol, decimal? TargetAud, decimal WeeklyAud);
    /// <summary>Positive moves money from the jar into the goal; negative moves it back.</summary>
    public sealed record MoneyRequest(decimal AmountAud);

    internal static object GoalJars(IEnumerable<GoalJar> goals) => goals.OrderBy(g => g.CreatedAtUtc).Select(g => new
    {
        id = g.Id,
        jar = g.Jar.ToString(),
        symbol = g.Symbol,
        symbolName = JarCatalog.Find(g.Jar, g.Symbol)?.Name ?? g.Symbol,
        name = g.Name,
        targetAud = g.TargetAud,
        weeklyAud = g.WeeklyAud,
        nextWeeklyDate = g.NextWeeklyDate,
        balanceAud = g.BalanceAud,
        photoVersion = g.PhotoAtUtc?.ToUnixTimeMilliseconds()
    });

    private static IResult NoGoal() => Problem(404, "goal.not_found", "That goal isn't there any more.");

    /// <summary>A change to one child's goal jars, one at a time so money can't be moved or spent twice.</summary>
    private static async Task<IResult> Change(Guid childId, ClaimsPrincipal user, FamilyDbContext db, Func<Task<IResult>> work, CancellationToken ct)
    {
        if (!await Visible(childId, user, db, ct) || !await db.Children.AnyAsync(c => c.Id == childId, ct))
            return Problem(404, "child.not_found", "That child isn't in your family.");
        return await JarEndpoints.OneAtATime(db, childId, work, ct);
    }

    private static Task<GoalJar?> FindGoal(FamilyDbContext db, Guid childId, Guid goalId, CancellationToken ct) =>
        db.GoalJars.FirstOrDefaultAsync(g => g.Id == goalId && g.ChildId == childId, ct);

    private static Task<ChildWallet> Wallet(FamilyDbContext db, Guid childId, CancellationToken ct) =>
        db.Wallets.Include("_ledger").FirstAsync(w => w.ChildId == childId, ct);

    private static void MapGoalJars(RouteGroupBuilder v1)
    {
        v1.MapPost("/children/{childId:guid}/goal-jars", (Guid childId, [FromBody] GoalJarRequest body,
            ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) => Change(childId, user, db, async () =>
        {
            if (await db.GoalJars.CountAsync(g => g.ChildId == childId, ct) >= GoalJar.MaxPerChild)
                return Problem(400, "goal.too_many", $"A child can have up to {GoalJar.MaxPerChild} goals.");
            var goal = GoalJar.New(childId);
            var set = goal.Set(body.Name, body.Jar, body.Symbol, body.TargetAud, body.WeeklyAud, ChoreTask.Today());
            if (set.IsFailure) return Problem(400, set.Error.Code, set.Error.Message);
            db.GoalJars.Add(goal);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { id = goal.Id });
        }, ct)).RequireAuthorization("Parent");

        v1.MapPut("/children/{childId:guid}/goal-jars/{goalId:guid}", (Guid childId, Guid goalId, [FromBody] GoalJarRequest body,
            ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) => Change(childId, user, db, async () =>
        {
            if (await FindGoal(db, childId, goalId, ct) is not { } goal) return NoGoal();
            var set = goal.Set(body.Name, body.Jar, body.Symbol, body.TargetAud, body.WeeklyAud, ChoreTask.Today());
            if (set.IsFailure) return Problem(400, set.Error.Code, set.Error.Message);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        }, ct)).RequireAuthorization("Parent");

        // Whatever is still in the goal goes back to its jar.
        v1.MapDelete("/children/{childId:guid}/goal-jars/{goalId:guid}", (Guid childId, Guid goalId,
            ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) => Change(childId, user, db, async () =>
        {
            if (await FindGoal(db, childId, goalId, ct) is not { } goal) return NoGoal();
            if (goal.BalanceAud > 0) goal.Move(await Wallet(db, childId, ct), -goal.BalanceAud);
            db.GoalJars.Remove(goal);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        }, ct)).RequireAuthorization("Parent");

        v1.MapPost("/children/{childId:guid}/goal-jars/{goalId:guid}/money", (Guid childId, Guid goalId, [FromBody] MoneyRequest body,
            ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) => Change(childId, user, db, async () =>
        {
            if (await FindGoal(db, childId, goalId, ct) is not { } goal) return NoGoal();
            var moved = goal.Move(await Wallet(db, childId, ct), body.AmountAud);
            if (moved.IsFailure) return Problem(400, moved.Error.Code, moved.Error.Message);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        }, ct)).RequireAuthorization("Parent");

        v1.MapPut("/children/{childId:guid}/goal-jars/{goalId:guid}/photo", async (Guid childId, Guid goalId, HttpRequest request,
            ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) =>
        {
            if (!await Visible(childId, user, db, ct)) return Problem(404, "child.not_found", "That child isn't in your family.");
            using var buffer = new MemoryStream();
            var chunk = new byte[64 * 1024];
            int read;
            while ((read = await request.Body.ReadAsync(chunk, ct)) > 0)
            {
                buffer.Write(chunk, 0, read);
                if (buffer.Length > ChorePhoto.MaxBytes) return Problem(400, "photo.too_large", "That photo is too big.");
            }
            if (ChorePhoto.CleanJpeg(buffer.ToArray()) is not { } jpeg)
                return Problem(400, "photo.not_a_photo", "That file isn't a photo we can use.");

            if (await FindGoal(db, childId, goalId, ct) is not { } goal) return NoGoal();
            var photo = await db.GoalJarPhotos.FirstOrDefaultAsync(p => p.GoalId == goalId, ct);
            if (photo is null) db.GoalJarPhotos.Add(GoalJarPhoto.For(goalId, jpeg));
            else photo.Replace(jpeg);
            goal.PhotoChanged(DateTimeOffset.UtcNow);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        }).RequireAuthorization("Parent");

        v1.MapGet("/children/{childId:guid}/goal-jars/{goalId:guid}/photo", async (Guid childId, Guid goalId,
            ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) =>
        {
            if (!await Visible(childId, user, db, ct) || await FindGoal(db, childId, goalId, ct) is null) return Results.NotFound();
            var photo = await db.GoalJarPhotos.AsNoTracking().FirstOrDefaultAsync(p => p.GoalId == goalId, ct);
            return photo is null ? Results.NotFound() : Results.Bytes(photo.Data, "image/jpeg");
        }).RequireAuthorization("ChildReadOnly");
    }

    public static void Map(WebApplication app)
    {
        var v1 = app.MapGroup("/api/v1");

        v1.MapPut("/children/{childId:guid}/goals/{jar}", async (Guid childId, JarKind jar, [FromBody] GoalRequest body,
            ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) =>
        {
            if (!Enum.IsDefined(jar) || !await Visible(childId, user, db, ct))
                return Problem(404, "child.not_found", "That child isn't in your family.");
            var goal = await db.JarGoals.FirstOrDefaultAsync(g => g.ChildId == childId && g.Jar == jar, ct);
            if (goal is null) db.JarGoals.Add(goal = JarGoal.For(childId, jar));
            var set = goal.Set(body.Name, body.TargetAud, body.WeeklyAud, ChoreTask.Today());
            if (set.IsFailure) return Problem(400, set.Error.Code, set.Error.Message);
            if (childId == Caller(user)) await JarEndpoints.EnsureOwnWallet(db, childId, ct);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        }).RequireAuthorization("Parent");

        MapGoalJars(v1);

        // The child passed a lesson's quiz. No money is involved, so their own login records it.
        v1.MapPut("/me/lessons/{lessonId}", async (string lessonId, ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) =>
        {
            var caller = Caller(user);
            var child = await db.Children.AsNoTracking().FirstOrDefaultAsync(c => c.ChildLoginUserId == caller, ct);
            if (child is null || !LessonIdShape().IsMatch(lessonId)) return Results.NotFound();
            var done = await db.Lessons.Where(l => l.ChildId == child.Id).Select(l => l.LessonId).ToListAsync(ct);
            if (!done.Contains(lessonId) && done.Count < 50)
            {
                db.Lessons.Add(LessonProgress.Done(child.Id, lessonId));
                await db.SaveChangesAsync(ct);
            }
            return Results.NoContent();
        }).RequireAuthorization("Child");
    }
}
