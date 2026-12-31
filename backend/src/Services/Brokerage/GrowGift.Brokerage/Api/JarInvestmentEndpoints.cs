using System.Net.Http.Json;
using System.Security.Claims;
using GrowGift.Brokerage.Domain;
using GrowGift.Brokerage.Infrastructure.Fx;
using GrowGift.Brokerage.Infrastructure.Persistence;
using GrowGift.Brokerage.Infrastructure.ViewTrade.Trading;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace GrowGift.Brokerage.Api;

/// <summary>
/// Turns a child's jar money into real orders, paid from cash already in the ViewTrade account: the child's own
/// account when children have one, otherwise the parent's. The browser says only which child; amounts and symbols
/// come from Family, which takes the money out of the jars before anything is sent.
/// </summary>
public static class JarInvestmentEndpoints
{
    public sealed record InvestBody(Guid ChildId, Guid? GoalId = null);
    private sealed record Line(Guid Id, string Jar, string Symbol, decimal AmountAud, string State);
    private sealed record Reservation(bool Replay, string ChildName, List<Line> Items);
    private sealed record Outcome(Guid Id, string State, string? OrderRef);
    private sealed record Failure(FailureDetail? Error);
    private sealed record FailureDetail(string Code, string Message);

    public static IEndpointRouteBuilder MapJarInvestmentEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/v1/trading/jar-investments", Invest)
            .RequireAuthorization("Applicant")
            .WithSummary("Buy real shares with a child's jar money (requires a GUID Idempotency-Key)");
        return app;
    }

    private static IResult Problem(int status, string code, string message) =>
        Results.Json(new { error = new { code, message } }, statusCode: status);

    public static async Task<IResult> Invest(
        [FromBody] InvestBody body,
        [FromHeader(Name = "Idempotency-Key")] string? idempotencyKey,
        ClaimsPrincipal user,
        ViewTradeTradingOptions options,
        ChildAccountOptions children,
        BrokerageDbContext db,
        IViewTradeOrderService orders,
        IViewTradePortfolioService portfolio,
        IFxRateProvider fx,
        IHttpClientFactory httpFactory,
        ILogger<InvestBody> logger,
        CancellationToken ct)
    {
        if (!Guid.TryParse(idempotencyKey, out var batchId))
            return Problem(400, "trading.missing_idempotency_key", "Send an Idempotency-Key header (a GUID).");
        var sub = user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("sub");
        var email = user.FindFirstValue(ClaimTypes.Email) ?? user.FindFirstValue("email");
        if (!Guid.TryParse(sub, out var userId)) return Results.Unauthorized();
        if (user.Claims.Any(c => (c.Type == "role" || c.Type == ClaimTypes.Role) && c.Value.Equals("child", StringComparison.OrdinalIgnoreCase)))
            return Problem(403, "trading.child_account", "Ask a grown-up to do this.");
        if (!options.IsConfigured)
            return Problem(503, "trading.unavailable", "Trading is temporarily unavailable.");

        // Which account pays is settled before any jar is touched.
        (long UmaUserId, string AccountRef)? childAccount = null;
        var parentAccount = user.FindFirstValue("viewtrade_account");
        // The account holder's own jars always use their own account.
        if (children.Enabled && body.ChildId != userId)
        {
            childAccount = ChildAccountRules.BuyingAccount(await db.OnboardingApplications.AsNoTracking()
                .FirstOrDefaultAsync(a => a.UserId == body.ChildId && a.CustodianUserId == userId, ct));
            if (childAccount is null)
                return Problem(403, "trading.child_account_needed", "Open a share account for this child first.");
        }
        else if (!TradingEndpoints.Eligibility(user, options).Ok || string.IsNullOrWhiteSpace(email))
        {
            return Problem(403, "trading.no_account", "You need an approved ViewTrade account before buying shares.");
        }

        try { await fx.ToUsdAsync(1m, "AUD", ct); }
        catch (FxUnavailableException)
        {
            return Problem(503, "trading.fx_unavailable", "We couldn't get an exchange rate just now, so nothing was bought. Please try again shortly.");
        }

        var family = httpFactory.CreateClient("family");
        var path = $"/api/v1/internal/v1/children/{body.ChildId}/jar-investments";
        Reservation? reservation;
        try
        {
            var response = await family.PostAsJsonAsync($"{path}?userId={userId}", new { batchId, goalId = body.GoalId }, ct);
            if (!response.IsSuccessStatusCode)
            {
                var failure = (await response.Content.ReadFromJsonAsync<Failure>(ct))?.Error;
                return Problem((int)response.StatusCode, failure?.Code ?? "jar.unavailable", failure?.Message ?? "Nothing was bought. Please try again.");
            }
            reservation = await response.Content.ReadFromJsonAsync<Reservation>(ct);
        }
        catch (Exception ex) when (ex is HttpRequestException or System.Text.Json.JsonException
                                   || (ex is TaskCanceledException && !ct.IsCancellationRequested))
        {
            return Problem(503, "jar.unavailable", "We couldn't reach the jars just now, so nothing was bought. Check the jars before trying again.");
        }
        if (reservation is null) return Problem(503, "jar.unavailable", "Nothing was bought. Please try again.");
        if (reservation.Replay) return Results.Ok(new { items = reservation.Items });

        // The money is now out of the jars: finish and record every order even if the browser goes away.
        var none = CancellationToken.None;
        async Task Report(IEnumerable<Outcome> outcomes)
        {
            var list = outcomes.ToList();
            for (var attempt = 1; attempt <= 3; attempt++)
            {
                try
                {
                    var response = await family.PostAsJsonAsync($"{path}/{batchId}/results", list, none);
                    if (response.IsSuccessStatusCode) return;
                }
                catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException) { }
                await Task.Delay(500 * attempt, none);
            }
            logger.LogError("Jar batch {BatchId}: couldn't record the order results in Family; reconcile by hand. {Results}",
                batchId, string.Join(", ", list.Select(o => $"{o.Id}={o.State}")));
        }

        // Stop early if ViewTrade says the parent's account can't cover it. (No figure: ViewTrade decides.)
        if (childAccount is null)
        {
            try
            {
                var total = (await fx.ToUsdAsync(reservation.Items.Sum(i => i.AmountAud), "AUD", none)).UsdAmount;
                var cash = (await portfolio.GetAsync(userId, email!, none)).Cash;
                if (cash is { } available && available < total)
                {
                    await Report(reservation.Items.Select(i => new Outcome(i.Id, "not_placed", null)));
                    return Problem(422, "trading.insufficient_cash",
                        $"Your ViewTrade account has US${available:N2} in cash and this needs about US${total:N2}. Nothing was bought.");
                }
            }
            catch (Exception ex) when (ex is ViewTradePortfolioException or ViewTradeSessionException or FxUnavailableException)
            {
                logger.LogWarning("Jar batch {BatchId}: cash couldn't be checked ({Kind}).", batchId, ex.GetType().Name);
            }
        }

        var items = new List<Line>();
        foreach (var line in reservation.Items)
        {
            string state;
            string? orderRef = null;
            try
            {
                var usd = (await fx.ToUsdAsync(line.AmountAud, "AUD", none)).UsdAmount;
                var key = $"jar-{line.Id:N}";
                var result = childAccount is { } child
                    ? await orders.PlaceNotionalBuyAsync(userId, child.UmaUserId, child.AccountRef, line.Symbol, usd, key, none)
                    : await orders.PlaceAsync(userId, email!, parentAccount!, new PlaceOrderRequest(OrderSide.Buy, line.Symbol, 0, usd), key, none);
                orderRef = result.OrderRef;
                state = result.State switch
                {
                    OrderState.Rejected or OrderState.Failed => "not_placed",
                    OrderState.Unconfirmed => "unconfirmed",
                    _ => "ordered"
                };
            }
            catch (Exception ex) when (ex is ViewTradeSessionException or FxUnavailableException)
            {
                state = "not_placed"; // nothing was sent
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Jar investment {Id}: unexpected failure while ordering.", line.Id);
                state = "unconfirmed";
            }
            await Report([new Outcome(line.Id, state, orderRef)]);
            items.Add(line with { State = state });
        }
        return Results.Ok(new { items });
    }
}
