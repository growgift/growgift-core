using FluentAssertions;
using GrowGift.Family.Domain;
using GrowGift.SharedKernel.Domain;
using Xunit;

namespace GrowGift.Domain.Tests;

public class JarInvestingTests
{
    private static ChildWallet Wallet(decimal earned)
    {
        var wallet = ChildWallet.Open(Guid.NewGuid());
        wallet.DepositRewardSplit(Money.Of(earned, "AUD"), Guid.NewGuid());
        return wallet;
    }

    private static JarChoice[] Choices(Guid childId) =>
    [
        JarChoice.Create(childId, JarKind.Shares, "AAPL"),
        JarChoice.Create(childId, JarKind.Indices, "VOO"),
        JarChoice.Create(childId, JarKind.Etfs, "VT")
    ];

    [Fact]
    public void Nothing_is_bought_until_the_three_jars_hold_fifty_dollars_between_them()
    {
        var wallet = Wallet(49.99m);
        JarInvesting.Plan(wallet, Choices(wallet.ChildId)).Error.Code.Should().Be("jar.below_minimum");
    }

    [Fact]
    public void At_fifty_dollars_every_jar_is_bought_into_its_pick()
    {
        var wallet = Wallet(50m);
        var lines = JarInvesting.Plan(wallet, Choices(wallet.ChildId)).Value;
        lines.Select(l => l.Symbol).Should().Equal("AAPL", "VOO", "VT");
        lines.Sum(l => l.AmountAud).Should().Be(50m);
    }

    [Fact]
    public void A_jar_with_money_needs_a_pick()
    {
        var wallet = Wallet(60m);
        JarInvesting.Plan(wallet, Choices(wallet.ChildId).Take(2).ToList()).Error.Code.Should().Be("jar.no_choice");
    }

    [Theory]
    [InlineData("not_placed", true)]
    [InlineData("ordered", false)]
    [InlineData("unconfirmed", false)]
    public void Money_returns_to_the_jar_only_when_definitely_not_ordered_and_only_once(string state, bool returns)
    {
        var investment = JarInvestment.Start(Guid.NewGuid(), Guid.NewGuid(), JarKind.Shares, "AAPL", 20m);
        investment.Settle(state, null).Should().Be(returns);
        investment.Settle("not_placed", null).Should().BeFalse();
    }

    [Fact]
    public void Only_listed_options_can_be_picked()
    {
        JarCatalog.Find(JarKind.Indices, "voo")!.Name.Should().Be("S&P 500");
        JarCatalog.Find(JarKind.Indices, "AAPL").Should().BeNull();
    }
}
