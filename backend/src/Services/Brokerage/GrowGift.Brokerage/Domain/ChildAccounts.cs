namespace GrowGift.Brokerage.Domain;

/// <summary>
/// A separate brokerage account per child. Interim: ViewTrade's final form for this is still being built, so this
/// uses the individual form with the parent as applicant, and is off unless ChildAccounts:Enabled is set. While off,
/// a child's shares are bought into the parent's account and labelled with the child's name.
/// </summary>
public sealed record ChildAccountOptions(bool Enabled);

public static class ChildAccountRules
{
    /// <summary>
    /// The account a child's shares are bought into, or null when there is none to use. Never falls back to the
    /// parent's own account.
    /// </summary>
    public static (long UmaUserId, string AccountRef)? BuyingAccount(OnboardingApplication? application) =>
        application is { CustodianUserId: not null, Status: OnboardingStatus.Approved, ViewTradeUmaUserId: { } uma }
        && !string.IsNullOrWhiteSpace(application.ViewTradeAccountRef)
            ? (uma, application.ViewTradeAccountRef!)
            : null;
}
