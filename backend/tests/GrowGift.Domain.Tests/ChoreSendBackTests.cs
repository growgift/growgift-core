using FluentAssertions;
using GrowGift.Family.Domain;
using GrowGift.SharedKernel.Domain;
using Xunit;

namespace GrowGift.Domain.Tests;

public class ChoreSendBackTests
{
    private static ChoreTask NewTask(Guid parentId) =>
        ChoreTask.Create(Guid.NewGuid(), parentId, "Make your bed", null,
            Money.Of(3m, "AUD"), DateOnly.FromDateTime(DateTime.UtcNow), TaskRecurrence.OneTime, false).Value;

    [Fact]
    public void A_sent_back_chore_returns_to_the_to_do_list_until_the_child_says_done_again()
    {
        var parent = Guid.NewGuid();
        var task = NewTask(parent);
        task.SubmitForApproval(null);

        task.SendBack(parent).IsSuccess.Should().BeTrue();
        task.State.Should().Be(TaskState.Open);
        task.SentBackAtUtc.Should().NotBeNull();

        task.SubmitForApproval(null);
        task.SentBackAtUtc.Should().BeNull();
    }

    [Fact]
    public void Only_a_done_chore_can_be_sent_back_and_only_by_its_parent()
    {
        var parent = Guid.NewGuid();
        var task = NewTask(parent);
        task.SendBack(parent).Error.Code.Should().Be("task.state");

        task.SubmitForApproval(null);
        task.SendBack(Guid.NewGuid()).Error.Code.Should().Be("task.approver");
    }
}
