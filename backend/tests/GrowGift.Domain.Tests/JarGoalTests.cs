using GrowGift.Family.Domain;
using Xunit;

namespace GrowGift.Domain.Tests;

public class JarGoalTests
{
    private static readonly DateOnly Monday = new(2027, 1, 4);

    [Fact]
    public void A_weekly_amount_starts_a_week_later_and_is_added_once_for_each_week_due()
    {
        var wallet = ChildWallet.Open(Guid.NewGuid());
        var goal = JarGoal.For(wallet.ChildId, JarKind.Indices);
        Assert.True(goal.Set("Nintendo", 450, 5, Monday).IsSuccess);

        Assert.Equal(0, goal.AddDue(wallet, Monday.AddDays(6)));
        Assert.Equal(1, goal.AddDue(wallet, Monday.AddDays(7)));
        Assert.Equal(0, goal.AddDue(wallet, Monday.AddDays(7)));   // running again adds nothing
        Assert.Equal(2, goal.AddDue(wallet, Monday.AddDays(21)));  // the weeks missed while switched off

        Assert.Equal(15, wallet.BalanceOf(JarKind.Indices).Amount);
        Assert.Equal(0, wallet.BalanceOf(JarKind.Shares).Amount);
        Assert.Equal(Monday.AddDays(28), goal.NextWeeklyDate);
    }

    [Fact]
    public void Switching_off_stops_it_and_changing_the_amount_keeps_the_day()
    {
        var goal = JarGoal.For(Guid.NewGuid(), JarKind.Shares);
        goal.Set(null, null, 5, Monday);
        goal.Set(null, null, 10, Monday.AddDays(3));
        Assert.Equal(Monday.AddDays(7), goal.NextWeeklyDate);
        goal.Set(null, null, 0, Monday.AddDays(4));
        Assert.Null(goal.NextWeeklyDate);
        Assert.Equal(0, goal.AddDue(ChildWallet.Open(goal.ChildId), Monday.AddDays(30)));
    }

    [Theory]
    [InlineData(null, -1)]
    [InlineData(null, 501)]
    [InlineData(null, 1.005)]
    [InlineData(0.0, 0)]
    public void Impossible_amounts_are_refused(double? target, double weekly) =>
        Assert.True(JarGoal.For(Guid.NewGuid(), JarKind.Etfs)
            .Set("x", target is null ? null : (decimal)target, (decimal)weekly, Monday).IsFailure);
}
