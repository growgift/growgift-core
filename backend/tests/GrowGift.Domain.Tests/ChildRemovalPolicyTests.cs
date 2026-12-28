using GrowGift.Family.Domain;
using Xunit;

namespace GrowGift.Domain.Tests;

public class ChildRemovalPolicyTests
{
    [Fact]
    public void A_child_with_nothing_in_their_name_can_be_removed() =>
        Assert.True(ChildRemovalPolicy.Check(hasShares: false, hasJarHistory: false).IsSuccess);

    [Fact]
    public void A_child_with_a_share_account_application_stays() =>
        Assert.Equal("child.has_account", ChildRemovalPolicy.Check(false, false, hasAccountApplication: true).Error.Code);

    [Theory]
    [InlineData(true, false, "child.has_shares")]
    [InlineData(false, true, "child.has_savings")]
    [InlineData(null, false, "child.shares_unknown")]
    public void Otherwise_removal_is_refused(bool? hasShares, bool hasJarHistory, string code) =>
        Assert.Equal(code, ChildRemovalPolicy.Check(hasShares, hasJarHistory).Error.Code);
}
