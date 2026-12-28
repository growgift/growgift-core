using GrowGift.Brokerage.Domain;
using Xunit;

namespace GrowGift.Brokerage.Tests;

public class ChildAccountTests
{
    private static OnboardingApplication Parent()
    {
        var parent = OnboardingApplication.Start(Guid.NewGuid());
        parent.SetAnswer("applicant.primary.name.first", "Pat");
        parent.SetAnswer("application.legalese.form-a2", "agree");
        parent.SetViewTradeUmaUserId(555);
        parent.CompleteWithResult("ACC-PARENT", "approved");
        return parent;
    }

    [Fact]
    public void A_childs_account_uses_the_parents_ViewTrade_user_and_details_but_not_their_agreements()
    {
        var parent = Parent();
        var childId = Guid.NewGuid();
        var child = OnboardingApplication.StartForChild(childId, parent);

        Assert.Equal((childId, (Guid?)parent.UserId, (long?)555), (child.UserId, child.CustodianUserId, child.ViewTradeUmaUserId));
        Assert.Equal(["applicant.primary.name.first"], child.Answers.Keys);
        Assert.Null(child.ViewTradeApplicationId);
        Assert.Null(child.ViewTradeAccountRef);
    }

    [Fact]
    public void Shares_are_bought_only_into_the_childs_own_approved_account()
    {
        var child = OnboardingApplication.StartForChild(Guid.NewGuid(), Parent());
        Assert.Null(ChildAccountRules.BuyingAccount(null));
        Assert.Null(ChildAccountRules.BuyingAccount(child));
        child.CompleteWithResult("", "submitted");
        Assert.Null(ChildAccountRules.BuyingAccount(child));
        Assert.Null(ChildAccountRules.BuyingAccount(Parent()));

        var approved = OnboardingApplication.StartForChild(Guid.NewGuid(), Parent());
        approved.CompleteWithResult("ACC-CHILD", "approved");
        Assert.Equal((555L, "ACC-CHILD"), ChildAccountRules.BuyingAccount(approved));
    }
}
