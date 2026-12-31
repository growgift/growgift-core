using System.Security.Claims;

namespace GrowGift.SharedKernel.Billing;

/// <summary>
/// Reads the subscription decision Identity put in the caller's access token. Identity is the only place that
/// decides (it knows the plan, the trial and whether enforcement is on); other services just obey the claim.
///
/// Fail-open on purpose: a token with no <c>billing_ok</c> claim (issued before billing existed, or by a service
/// that does not know about it) is NOT blocked. Only an explicit "false" blocks, and it makes the account
/// read-only: it can sign in and view everything, but not change anything.
/// </summary>
public static class BillingGate
{
    public const string ClaimType = "billing_ok";

    public static bool IsBlocked(ClaimsPrincipal user) =>
        string.Equals(user.FindFirst(ClaimType)?.Value, "false", StringComparison.OrdinalIgnoreCase);

    // Sent as POST but needed to look at things, or to finish something already paid for.
    private static readonly string[] AllowedWhenReadOnly =
    [
        "/api/v1/gifts/preview",
        "/api/v1/orders/sync-payment",
        "/api/v1/onboarding/resolve-existing",
        "/api/v1/auth/me/closure-request" // someone read-only must still be able to ask to leave
    ];

    /// <summary>Whether a read-only account's request must be refused. Service-to-service calls are left alone.</summary>
    public static bool BlocksRequest(ClaimsPrincipal user, string method, string? path)
    {
        if (!IsBlocked(user)) return false;
        if (method.ToUpperInvariant() is "GET" or "HEAD" or "OPTIONS") return false;
        var route = (path ?? "").TrimEnd('/');
        if (route.Contains("/internal/", StringComparison.OrdinalIgnoreCase)) return false;
        return !AllowedWhenReadOnly.Contains(route, StringComparer.OrdinalIgnoreCase);
    }

    public static readonly object BlockedBody = new
    {
        error = new
        {
            code = "subscription.required",
            message = "Your account is read-only because your subscription is paused or has ended. Resume or subscribe under My Profile to make changes again. Your gifts and investments are safe."
        }
    };
}
