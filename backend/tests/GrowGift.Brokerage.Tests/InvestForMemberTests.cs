using System.Net;
using System.Security.Claims;
using System.Text;
using GrowGift.Brokerage.Api;
using GrowGift.Brokerage.Domain;
using GrowGift.Brokerage.Infrastructure.Fx;
using GrowGift.Brokerage.Infrastructure.Persistence;
using GrowGift.Brokerage.Infrastructure.ViewTrade.Trading;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace GrowGift.Brokerage.Tests;

public class InvestForMemberTests
{
    private sealed class FakeFamily(HttpStatusCode status) : HttpMessageHandler, IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new(this, false) { BaseAddress = new Uri("http://family") };

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct) =>
            Task.FromResult(new HttpResponseMessage(status)
            {
                Content = new StringContent("""{"type":"child","name":"Sam"}""", Encoding.UTF8, "application/json")
            });
    }

    private sealed class FakeOrders(OrderState state) : IViewTradeOrderService
    {
        public List<string> Accounts { get; } = [];

        public Task<OrderOutcome> PlaceAsync(Guid userId, string email, string account, PlaceOrderRequest order, string key, CancellationToken ct)
        {
            Accounts.Add(account);
            return Task.FromResult(new OrderOutcome(state, "ref-1", null, ""));
        }

        public Task<OrderOutcome> PlaceNotionalBuyAsync(Guid userId, long viewTradeUserId, string account, string symbol, decimal usd, string key, CancellationToken ct) =>
            throw new InvalidOperationException("Child accounts are off.");

        public Task<OrderOutcome?> GetFinalOutcomeAsync(Guid userId, string key, CancellationToken ct) => Task.FromResult<OrderOutcome?>(null);
    }

    private sealed class NoPortfolio : IViewTradePortfolioService
    {
        public Task<ViewTradePortfolio> GetAsync(Guid userId, string email, CancellationToken ct) => throw new InvalidOperationException();
    }

    private sealed class HalfRate : IFxRateProvider
    {
        public Task<UsdConversion> ToUsdAsync(decimal amount, string currency, CancellationToken ct) =>
            Task.FromResult(new UsdConversion(amount / 2, 0.5m, "test"));
    }

    private sealed class Log : IFamilyInvestmentLog
    {
        public List<FamilyInvestment> Rows { get; } = [];
        public Task AddAsync(FamilyInvestment investment, CancellationToken ct) { Rows.Add(investment); return Task.CompletedTask; }
        public Task<IReadOnlyList<FamilyInvestment>> ListAsync(Guid userId, CancellationToken ct) => Task.FromResult<IReadOnlyList<FamilyInvestment>>(Rows);
    }

    private static async Task<(int? Status, FakeOrders Orders, Log Log)> Invest(
        Guid? member, HttpStatusCode family = HttpStatusCode.OK, OrderState state = OrderState.Accepted)
    {
        var orders = new FakeOrders(state);
        var log = new Log();
        var user = new ClaimsPrincipal(new ClaimsIdentity(
        [
            new Claim("sub", Guid.NewGuid().ToString()), new Claim("email", "p@example.com"), new Claim("role", "parent"),
            new Claim("kyc_status", "approved"), new Claim("viewtrade_account", "PARENT-1")
        ], "test"));
        var result = await TradingEndpoints.PlaceOrder(
            new TradingEndpoints.OrderBody("BUY", "AAPL", 0, false, 40m, member), Guid.NewGuid().ToString(), user,
            new ViewTradeTradingOptions("http://sso", "http://trading", "1", "1"), orders, new NoPortfolio(), new HalfRate(),
            new ChildAccountOptions(false), null!, new FakeFamily(family), log, NullLogger<TradingEndpoints.OrderBody>.Instance, default);
        return ((result as IStatusCodeHttpResult)?.StatusCode, orders, log);
    }

    [Fact]
    public async Task An_investment_for_a_family_member_is_recorded_with_who_it_was_for()
    {
        var (status, orders, log) = await Invest(Guid.NewGuid());
        Assert.Equal(200, status);
        Assert.Equal("PARENT-1", Assert.Single(orders.Accounts));
        var row = Assert.Single(log.Rows);
        Assert.Equal(("Sam", "AAPL", 40m, "ordered"), (row.MemberName, row.Symbol, row.AmountAud, row.State));
    }

    [Fact]
    public async Task For_myself_nothing_extra_is_recorded()
    {
        var (_, orders, log) = await Invest(null);
        Assert.Single(orders.Accounts);
        Assert.Empty(log.Rows);
    }

    [Theory]
    [InlineData(HttpStatusCode.NotFound, 404)]
    [InlineData(HttpStatusCode.InternalServerError, 503)]
    public async Task Nothing_is_sent_unless_the_person_is_confirmed_as_family(HttpStatusCode family, int expected)
    {
        var (status, orders, log) = await Invest(Guid.NewGuid(), family);
        Assert.Equal(expected, status);
        Assert.Empty(orders.Accounts);
        Assert.Empty(log.Rows);
    }

    [Fact]
    public async Task A_rejected_order_is_not_recorded()
    {
        var (_, _, log) = await Invest(Guid.NewGuid(), state: OrderState.Rejected);
        Assert.Empty(log.Rows);
    }
}
