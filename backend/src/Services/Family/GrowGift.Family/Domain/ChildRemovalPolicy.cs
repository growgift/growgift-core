using GrowGift.SharedKernel.Results;

namespace GrowGift.Family.Domain;

/// <summary>A child added by mistake can be removed, but only while nothing has been put in their name.</summary>
public static class ChildRemovalPolicy
{
    /// <param name="hasShares">Null when it couldn't be checked, which refuses the removal.</param>
    /// <param name="hasAccountApplication">Whether a share account has been applied for. Null when it couldn't be checked.</param>
    public static Result Check(bool? hasShares, bool hasJarHistory, bool? hasAccountApplication = false)
    {
        if (hasAccountApplication is null)
            return Result.Failure(Error.Conflict("child.account_unknown", "We couldn't check for a share account just now. Please try again shortly."));
        if (hasAccountApplication.Value)
            return Result.Failure(Error.Conflict("child.has_account", "A share account has been applied for, so this child can't be removed."));
        if (hasShares is null)
            return Result.Failure(Error.Conflict("child.shares_unknown", "We couldn't check for shares just now. Please try again shortly."));
        if (hasShares.Value)
            return Result.Failure(Error.Conflict("child.has_shares", "Shares have been allocated to this child, so they can't be removed."));
        if (hasJarHistory)
            return Result.Failure(Error.Conflict("child.has_savings", "This child has money recorded in their jars, so they can't be removed."));
        return Result.Success();
    }
}
