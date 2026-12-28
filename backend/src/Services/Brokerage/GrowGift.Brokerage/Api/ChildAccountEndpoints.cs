using System.Net.Http.Json;
using System.Security.Claims;
using GrowGift.Brokerage.Domain;
using GrowGift.Brokerage.Infrastructure.Persistence;
using GrowGift.Brokerage.Infrastructure.ViewTrade.Onboarding;
using Microsoft.EntityFrameworkCore;

namespace GrowGift.Brokerage.Api;

public static class ChildAccountEndpoints
{
    public static IEndpointRouteBuilder MapChildAccountEndpoints(this IEndpointRouteBuilder app)
    {
        // The accounts the caller holds for their children.
        app.MapGet("/api/v1/onboarding/child-accounts", async (ClaimsPrincipal user, ChildAccountOptions options,
            BrokerageDbContext db, IViewTradeApplicationLookup lookup, ILogger<Program> logger, CancellationToken ct) =>
        {
            if (!options.Enabled) return Results.Ok(new { enabled = false, accounts = Array.Empty<object>() });
            var userId = Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var rows = await db.OnboardingApplications.Where(a => a.CustodianUserId == userId).ToListAsync(ct);
            foreach (var row in rows) await RefreshAsync(row, lookup, db, logger, ct);
            return Results.Ok(new { enabled = true, accounts = rows.Select(r => new { childId = r.UserId, status = r.Status.ToString() }) });
        }).RequireAuthorization("Applicant");

        // Service-to-service (the Gateway refuses /internal/). With userId, only that user's family gets an answer.
        app.MapGet("/internal/v1/child-accounts/{childId:guid}", async (Guid childId, Guid? userId, ChildAccountOptions options,
            BrokerageDbContext db, IViewTradeApplicationLookup lookup, IHttpClientFactory httpFactory, ILogger<Program> logger,
            CancellationToken ct) =>
        {
            if (!options.Enabled) return Results.Ok(new { enabled = false, approved = false, hasApplication = false });
            if (userId is { } caller)
            {
                var member = await IsFamilyChildAsync(childId, caller, httpFactory, ct);
                if (member is null) return Results.StatusCode(503);
                if (!member.Value) return Results.NotFound();
            }
            var row = await db.OnboardingApplications.FirstOrDefaultAsync(a => a.UserId == childId && a.CustodianUserId != null, ct);
            if (row is not null) await RefreshAsync(row, lookup, db, logger, ct);
            return Results.Ok(new
            {
                enabled = true,
                approved = ChildAccountRules.BuyingAccount(row) is not null,
                hasApplication = row?.ViewTradeApplicationId is not null
            });
        });

        return app;
    }

    /// <summary>Asks Family whether this child is in the caller's family. Null when it can't say.</summary>
    internal static async Task<bool?> IsFamilyChildAsync(Guid childId, Guid userId, IHttpClientFactory httpFactory, CancellationToken ct)
    {
        try
        {
            var response = await httpFactory.CreateClient("family").GetAsync($"/api/v1/internal/v1/children/{childId}/member?userId={userId}", ct);
            if (!response.IsSuccessStatusCode) return null;
            return (await response.Content.ReadFromJsonAsync<Membership>(ct))?.Member;
        }
        catch (Exception ex) when (ex is HttpRequestException or System.Text.Json.JsonException
                                   || (ex is TaskCanceledException && !ct.IsCancellationRequested))
        {
            return null;
        }
    }

    /// <summary>ViewTrade issues the account number after submission, so a waiting application is re-read.</summary>
    private static async Task RefreshAsync(OnboardingApplication row, IViewTradeApplicationLookup lookup,
        BrokerageDbContext db, ILogger logger, CancellationToken ct)
    {
        if (row.Status != OnboardingStatus.Pending || row.ViewTradeUmaUserId is not { } uma || row.ViewTradeApplicationId is not { } id) return;
        try
        {
            var found = (await lookup.ListApplicationsForKnownUserAsync(uma, ct)).FirstOrDefault(a => a.ApplicationId == id);
            if (found is null || ExistingAccountEvaluator.Classify(found) != ExistingAccountEvaluator.AppKind.Approved) return;
            row.CompleteWithResult(found.AccountRef!, "approved");
            await db.SaveChangesAsync(ct);
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested) { throw; }
        catch (Exception e)
        {
            logger.LogWarning("Couldn't refresh a child account application ({Kind}).", e.GetType().Name);
        }
    }

    private sealed record Membership(bool Member);
}
