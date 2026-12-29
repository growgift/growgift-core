using FluentAssertions;
using GrowGift.Family.Domain;
using GrowGift.SharedKernel.Domain;
using Xunit;

namespace GrowGift.Domain.Tests;

public class ChoreRepeatTests
{
    private static readonly DateOnly Today = new(2026, 3, 10);
    private static readonly Guid Parent = Guid.NewGuid();

    private static ChoreTask NewTask(DateOnly due, TaskRecurrence repeat = TaskRecurrence.Daily) =>
        ChoreTask.Create(Guid.NewGuid(), Parent, "Make your bed", null, Money.Of(3m, "AUD"), due, repeat, false).Value;

    [Fact]
    public void An_approved_daily_chore_stays_closed_until_tomorrow()
    {
        var task = NewTask(Today);
        task.Approve(Parent, Today);
        var next = task.SpawnNextOccurrence(Today)!;

        next.DueDate.Should().Be(Today.AddDays(1));
        next.Approve(Parent, Today).Error.Code.Should().Be("task.not_yet");
        next.SubmitForApproval(null, Today).Error.Code.Should().Be("task.not_yet");
        next.Approve(Parent, Today.AddDays(1)).IsSuccess.Should().BeTrue();
    }

    [Fact]
    public void A_late_approval_does_not_reopen_the_missed_days()
    {
        var task = NewTask(Today.AddDays(-5));
        task.Approve(Parent, Today);
        task.SpawnNextOccurrence(Today)!.DueDate.Should().Be(Today.AddDays(1));

        var weekly = NewTask(Today.AddDays(-10), TaskRecurrence.Weekly);
        weekly.Approve(Parent, Today);
        weekly.SpawnNextOccurrence(Today)!.DueDate.Should().Be(Today.AddDays(4));
    }

    [Fact]
    public void A_one_off_chore_can_be_approved_before_its_due_date()
    {
        NewTask(Today.AddDays(3), TaskRecurrence.OneTime).Approve(Parent, Today).IsSuccess.Should().BeTrue();
    }

    [Fact]
    public void A_cancelled_chore_is_closed_and_only_its_parent_can_cancel_it()
    {
        var task = NewTask(Today);
        task.Cancel(Guid.NewGuid()).Error.Code.Should().Be("task.approver");
        task.Cancel(Parent).IsSuccess.Should().BeTrue();
        task.Approve(Parent, Today).Error.Code.Should().Be("task.state");
        task.Cancel(Parent).Error.Code.Should().Be("task.state");
    }
}
