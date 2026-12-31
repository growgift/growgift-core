using System.Net.Http.Json;

namespace GrowGift.Family.Api;

/// <summary>
/// Everything bought for one child: gifts redeemed for them, investments from their jars, and amounts a parent chose
/// to invest for them. The shares themselves sit in the parent's account, so these are amounts put in, not holdings.
/// </summary>
public static class Ownership
{
    public sealed record Item(string Symbol, decimal AmountAud, string Source, string? From, string? Message, DateTimeOffset AtUtc);

    public sealed record Gift(Guid GiftId, string Symbol, decimal Amount, string Currency, DateTimeOffset RedeemedAtUtc,
        string? GiverName = null, string? GreetingMessage = null);
    private sealed record Invested(string Symbol, decimal AmountAud, DateTimeOffset CreatedAtUtc);

    /// <summary>Complete is false when a service couldn't be reached, so the page can say the list is short.</summary>
    public static async Task<(List<Item> Items, List<Gift> Gifts, bool Complete)> ForChildAsync(Guid childId,
        IEnumerable<Domain.JarInvestment> jarInvestments, IHttpClientFactory http, CancellationToken ct)
    {
        var gifts = await Read<Gift>(http, "gifting", $"/api/v1/internal/v1/gifts/for-child/{childId}", ct);
        var direct = await Read<Invested>(http, "brokerage", $"/api/v1/internal/v1/members/{childId}/investments", ct);

        var items = (gifts ?? []).Select(g => new Item(g.Symbol, g.Amount, "gift", g.GiverName, g.GreetingMessage, g.RedeemedAtUtc))
            .Concat(jarInvestments.Where(i => i.State == Domain.InvestmentState.Ordered)
                .Select(i => new Item(i.Symbol, i.AmountAud, "jar", null, null, i.CreatedAtUtc)))
            .Concat((direct ?? []).Select(i => new Item(i.Symbol, i.AmountAud, "invested", null, null, i.CreatedAtUtc)))
            .OrderByDescending(i => i.AtUtc).ToList();
        return (items, gifts ?? [], gifts is not null && direct is not null);
    }

    private static async Task<List<T>?> Read<T>(IHttpClientFactory http, string client, string path, CancellationToken ct)
    {
        try
        {
            var response = await http.CreateClient(client).GetAsync(path, ct);
            return response.IsSuccessStatusCode ? await response.Content.ReadFromJsonAsync<List<T>>(ct) : null;
        }
        catch (Exception ex) when (ex is HttpRequestException or System.Text.Json.JsonException
                                   || (ex is TaskCanceledException && !ct.IsCancellationRequested))
        {
            return null;
        }
    }
}
