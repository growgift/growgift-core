using FluentAssertions;
using GrowGift.Family.Domain;
using GrowGift.SharedKernel.Domain;
using Xunit;

namespace GrowGift.Domain.Tests;

public class ChildWalletTests
{
    [Fact]
    public void Reward_splits_equally_across_three_jars()
    {
        var wallet = ChildWallet.Open(Guid.NewGuid());
        wallet.DepositRewardSplit(Money.Of(9.00m, "AUD"), Guid.NewGuid()).IsSuccess.Should().BeTrue();

        wallet.BalanceOf(JarKind.Shares).Amount.Should().Be(3.00m);
        wallet.BalanceOf(JarKind.Indices).Amount.Should().Be(3.00m);
        wallet.BalanceOf(JarKind.Etfs).Amount.Should().Be(3.00m);
    }

    [Fact]
    public void Remainder_cents_are_distributed_deterministically()
    {
        var wallet = ChildWallet.Open(Guid.NewGuid());
        wallet.DepositRewardSplit(Money.Of(1.00m, "AUD"), Guid.NewGuid());

        // 100c / 3 = 33c each + 1c remainder to the short-term jar.
        wallet.BalanceOf(JarKind.Shares).Amount.Should().Be(0.34m);
        wallet.BalanceOf(JarKind.Indices).Amount.Should().Be(0.33m);
        wallet.BalanceOf(JarKind.Etfs).Amount.Should().Be(0.33m);

        var total = wallet.BalanceOf(JarKind.Shares)
            .Add(wallet.BalanceOf(JarKind.Indices))
            .Add(wallet.BalanceOf(JarKind.Etfs));
        total.Amount.Should().Be(1.00m, "no cent may be created or destroyed");
    }

    [Fact]
    public void Spare_cents_take_turns_so_no_jar_falls_behind()
    {
        var wallet = ChildWallet.Open(Guid.NewGuid());
        for (var i = 0; i < 16; i++) wallet.DepositRewardSplit(Money.Of(2m, "AUD"), Guid.NewGuid());

        var balances = new[] { JarKind.Shares, JarKind.Indices, JarKind.Etfs }.Select(j => wallet.BalanceOf(j).Amount).ToList();
        balances.Sum().Should().Be(32m);
        (balances.Max() - balances.Min()).Should().BeLessThanOrEqualTo(0.01m);
    }

    [Fact]
    public void A_jar_has_no_time_lock_but_cannot_be_overdrawn()
    {
        var wallet = ChildWallet.Open(Guid.NewGuid());
        wallet.DepositRewardSplit(Money.Of(30m, "AUD"), Guid.NewGuid());

        wallet.Withdraw(JarKind.Etfs, Money.Of(10m, "AUD"), "invest").IsSuccess.Should().BeTrue();
        wallet.Withdraw(JarKind.Etfs, Money.Of(0.01m, "AUD"), "invest").Error.Code.Should().Be("jar.insufficient");
    }
}
