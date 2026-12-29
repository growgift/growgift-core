using System.Net;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using GrowGift.Brokerage.Api;
using GrowGift.Brokerage.Domain;
using GrowGift.Brokerage.Infrastructure.Fx;
using GrowGift.Brokerage.Infrastructure.ViewTrade.Trading;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace GrowGift.Brokerage.Tests;

public class JarInvestmentTests
{
    private static readonly string[] Symbols = ["AAPL", "VOO", "VT"];

    /// <summary>Stands in for the Family service: hands out three jar lines and records what it is told back.</summary>
    private sealed class FakeFamily(bool replay = false) : HttpMessageHandler, IHttpClientFactory
    {
        public List<string> Reported { get; } = [];
        public int Reservations { get; private set; }

        public HttpClient CreateClient(string name) => new(this, false) { BaseAddress = new Uri("http://family") };

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            if (request.RequestUri!.AbsolutePath.EndsWith("/results"))
            {
                using var doc = JsonDocument.Parse(await request.Content!.ReadAsStringAsync(ct));
                Reported.AddRange(doc.RootElement.EnumerateArray().Select(o => o.GetProperty("state").GetString()!));
                return new HttpResponseMessage(HttpStatusCode.NoContent);
            }
            Reservations++;
            var items = Symbols.Select(s => new { id = Guid.NewGuid(), jar = "Shares", symbol = s, amountAud = 20m, state = "placing" });
            return new HttpResponseMessage
            {
                Content = new StringContent(JsonSerializer.Serialize(new { replay, childName = "Sam", items }), Encoding.UTF8, "application/json")
            };
        }
    }

    private sealed class FakeOrders(params OrderState[] states) : IViewTradeOrderService
    {
        public List<(string Symbol, decimal? Usd, string Account)> Sent { get; } = [];

        public Task<OrderOutcome> PlaceAsync(Guid userId, string email, string account, PlaceOrderRequest order, string key, CancellationToken ct)
        {
            Sent.Add((order.Symbol, order.Notional, account));
            return Task.FromResult(new OrderOutcome(states[(Sent.Count - 1) % states.Length], "ref", null, ""));
        }

        public Task<OrderOutcome> PlaceNotionalBuyAsync(Guid userId, long viewTradeUserId, string account, string symbol, decimal usd, string key, CancellationToken ct) =>
            throw new InvalidOperationException("Child accounts are off.");

        public Task<OrderOutcome?> GetFinalOutcomeAsync(Guid userId, string key, CancellationToken ct) => Task.FromResult<OrderOutcome?>(null);
    }

    private sealed class FakePortfolio(decimal? cash) : IViewTradePortfolioService
    {
        public Task<ViewTradePortfolio> GetAsync(Guid userId, string email, CancellationToken ct) =>
            Task.FromResult(new ViewTradePortfolio([], cash, true, null));
    }

    private sealed class HalfRate : IFxRateProvider
    {
        public Task<UsdConversion> ToUsdAsync(decimal amount, string currency, CancellationToken ct) =>
            Task.FromResult(new UsdConversion(amount / 2, 0.5m, "test"));
    }

    private static Task<IResult> Invest(FakeFamily family, FakeOrders orders, decimal? cash = 1000m, bool approved = true, string? key = null)
    {
        var claims = new List<Claim> { new("sub", Guid.NewGuid().ToString()), new("email", "p@example.com"), new("role", "parent") };
        if (approved) claims.AddRange([new("kyc_status", "approved"), new("viewtrade_account", "PARENT-1")]);
        return JarInvestmentEndpoints.Invest(new(Guid.NewGuid()), key ?? Guid.NewGuid().ToString(),
            new ClaimsPrincipal(new ClaimsIdentity(claims, "test")),
            new ViewTradeTradingOptions("http://sso", "http://trading", "1", "1"), new ChildAccountOptions(false), null!,
            orders, new FakePortfolio(cash), new HalfRate(), family, NullLogger<JarInvestmentEndpoints.InvestBody>.Instance, default);
    }

    private static int? Status(IResult result) => (result as IStatusCodeHttpResult)?.StatusCode;

    [Fact]
    public async Task One_converted_order_per_jar_from_the_parents_account()
    {
        var family = new FakeFamily();
        var orders = new FakeOrders(OrderState.Accepted);
        Assert.Equal(200, Status(await Invest(family, orders)));
        Assert.Equal(Symbols, orders.Sent.Select(o => o.Symbol));
        Assert.All(orders.Sent, o => Assert.Equal((10m, "PARENT-1"), (o.Usd, o.Account)));
        Assert.Equal(["ordered", "ordered", "ordered"], family.Reported);
    }

    [Fact]
    public async Task Each_order_reports_its_own_result()
    {
        var family = new FakeFamily();
        await Invest(family, new FakeOrders(OrderState.Rejected, OrderState.Unconfirmed, OrderState.Filled));
        Assert.Equal(["not_placed", "unconfirmed", "ordered"], family.Reported);
    }

    [Fact]
    public async Task Too_little_cash_sends_nothing_and_returns_the_money()
    {
        var family = new FakeFamily();
        var orders = new FakeOrders(OrderState.Accepted);
        Assert.Equal(422, Status(await Invest(family, orders, cash: 29.99m)));
        Assert.Empty(orders.Sent);
        Assert.Equal(["not_placed", "not_placed", "not_placed"], family.Reported);
    }

    [Fact]
    public async Task A_repeated_request_orders_nothing_more()
    {
        var orders = new FakeOrders(OrderState.Accepted);
        Assert.Equal(200, Status(await Invest(new FakeFamily(replay: true), orders)));
        Assert.Empty(orders.Sent);
    }

    [Fact]
    public async Task Without_an_approved_account_or_a_key_the_jars_are_not_touched()
    {
        var family = new FakeFamily();
        var orders = new FakeOrders(OrderState.Accepted);
        Assert.Equal(403, Status(await Invest(family, orders, approved: false)));
        Assert.Equal(400, Status(await Invest(family, orders, key: "nope")));
        Assert.Equal(0, family.Reservations);
        Assert.Empty(orders.Sent);
    }
}
