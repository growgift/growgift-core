using GrowGift.Family.Domain;
using GrowGift.SharedKernel.Domain;
using Xunit;

namespace GrowGift.Domain.Tests;

public class GoalJarTests
{
    private static readonly DateOnly Monday = new(2027, 1, 4);

    private static GoalJar Bike(Guid childId, decimal weekly = 0)
    {
        var goal = GoalJar.New(childId);
        Assert.True(goal.Set("Bike", JarKind.Indices, "VOO", 450, weekly, Monday).IsSuccess);
        return goal;
    }

    private static ChildWallet Wallet(decimal indices)
    {
        var wallet = ChildWallet.Open(Guid.NewGuid());
        wallet.Return(JarKind.Indices, Money.Of(indices, "AUD"), "test");
        return wallet;
    }

    [Fact]
    public void Money_moves_from_the_matching_jar_and_back_without_being_made_or_lost()
    {
        var wallet = Wallet(80);
        var goal = Bike(wallet.ChildId);
        Assert.True(goal.Move(wallet, 60).IsSuccess);
        Assert.Equal(60, goal.BalanceAud);
        Assert.Equal(20, wallet.BalanceOf(JarKind.Indices).Amount);
        Assert.True(goal.Move(wallet, -10).IsSuccess);
        Assert.Equal(50, goal.BalanceAud);
        Assert.Equal(30, wallet.BalanceOf(JarKind.Indices).Amount);
    }

    [Theory]
    [InlineData(81)]
    [InlineData(-1)]
    [InlineData(0)]
    [InlineData(1.005)]
    public void A_move_that_isnt_covered_or_isnt_money_is_refused(double amount)
    {
        var wallet = Wallet(80);
        var goal = Bike(wallet.ChildId);
        Assert.True(goal.Move(wallet, (decimal)amount).IsFailure);
        Assert.Equal(0, goal.BalanceAud);
        Assert.Equal(80, wallet.BalanceOf(JarKind.Indices).Amount);
    }

    [Fact]
    public void The_weekly_amount_goes_into_the_goal()
    {
        var goal = Bike(Guid.NewGuid(), weekly: 5);
        Assert.Equal(0, goal.AddDue(Monday.AddDays(6)));
        Assert.Equal(2, goal.AddDue(Monday.AddDays(14)));
        Assert.Equal(10, goal.BalanceAud);
    }

    [Fact]
    public void A_goal_needs_a_name_an_amount_and_a_listed_pick_of_its_own_type()
    {
        var goal = GoalJar.New(Guid.NewGuid());
        Assert.True(goal.Set(" ", JarKind.Shares, "AAPL", 100, 0, Monday).IsFailure);
        Assert.True(goal.Set("Bike", JarKind.Shares, "AAPL", null, 0, Monday).IsFailure);
        Assert.True(goal.Set("Bike", JarKind.Shares, "VOO", 100, 0, Monday).IsFailure);   // an index fund isn't a share pick
        Assert.True(goal.Set("Bike", JarKind.Shares, "AAPL", 100, 0, Monday).IsSuccess);
    }

    [Fact]
    public void The_type_cant_change_while_there_is_money_in_it()
    {
        var goal = Bike(Guid.NewGuid());
        goal.Add(5);
        Assert.True(goal.Set("Bike", JarKind.Shares, "AAPL", 450, 0, Monday).IsFailure);
        Assert.True(goal.Set("Bike", JarKind.Indices, "QQQ", 450, 0, Monday).IsSuccess);
    }

    [Fact]
    public void A_goal_is_invested_once_it_holds_fifty_dollars_by_itself()
    {
        var goal = Bike(Guid.NewGuid());
        goal.Add(49.99m);
        Assert.True(JarInvesting.PlanGoal(goal).IsFailure);
        goal.Add(0.01m);
        var plan = JarInvesting.PlanGoal(goal);
        Assert.True(plan.IsSuccess);
        Assert.Equal(("VOO", 50m), (plan.Value.Symbol, plan.Value.AmountAud));
    }
}
