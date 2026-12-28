using GrowGift.Brokerage.Infrastructure.ViewTrade.Trading;
using Xunit;

namespace GrowGift.Brokerage.Tests;

public class BuyByAmountTests
{
    [Theory]
    [InlineData(20)]
    [InlineData(50.25)]
    [InlineData(4500)]
    public void A_buy_within_the_gift_limits_becomes_a_dollar_order_with_no_quantity(double amount)
    {
        var order = TradeOrderValidator.Validate("buy", " aapl ", 0, 10_000, amount: (decimal)amount).Order!;
        Assert.Equal(new PlaceOrderRequest(OrderSide.Buy, "AAPL", 0, (decimal)amount), order);
    }

    [Theory]
    [InlineData("SELL", 0, 50, "trading.amount_only_for_buy")]
    [InlineData("BUY", 1, 50, "trading.amount_or_quantity")]
    [InlineData("BUY", 0, 19.99, "trading.amount_too_small")]
    [InlineData("BUY", 0, 4500.01, "trading.amount_too_large")]
    [InlineData("BUY", 0, 50.005, "trading.amount_decimals")]
    public void Bad_amounts_are_refused(string side, double quantity, double amount, string code) =>
        Assert.Equal(code, TradeOrderValidator.Validate(side, "AAPL", (decimal)quantity, 10_000, amount: (decimal)amount).Code);

    [Fact]
    public void A_buy_by_share_count_is_refused() =>
        Assert.Equal("trading.amount_required", TradeOrderValidator.Validate("BUY", "AAPL", 1, 10_000).Code);
}
