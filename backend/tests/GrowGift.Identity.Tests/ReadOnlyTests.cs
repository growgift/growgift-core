using System.Security.Claims;
using GrowGift.SharedKernel.Billing;
using Xunit;

namespace GrowGift.Identity.Tests;

public class ReadOnlyTests
{
    private static ClaimsPrincipal With(string billingOk) =>
        new(new ClaimsIdentity([new Claim(BillingGate.ClaimType, billingOk)], "test"));

    [Theory]
    [InlineData("POST", "/api/v1/trading/orders")]
    [InlineData("POST", "/api/v1/gifts/redeem")]
    [InlineData("POST", "/api/v1/orders")]
    [InlineData("PUT", "/api/v1/onboarding/answers")]
    [InlineData("DELETE", "/api/v1/children/1")]
    [InlineData("POST", "/api/v1/tasks/1/approve")]
    public void A_read_only_account_cannot_change_anything(string method, string path)
    {
        Assert.True(BillingGate.BlocksRequest(With("false"), method, path));
        Assert.False(BillingGate.BlocksRequest(With("true"), method, path));
    }

    [Theory]
    [InlineData("GET", "/api/v1/trading/portfolio")]
    [InlineData("POST", "/api/v1/gifts/preview")]
    [InlineData("POST", "/api/v1/orders/sync-payment")]
    [InlineData("POST", "/api/v1/onboarding/resolve-existing")]
    [InlineData("POST", "/internal/v1/children/claim")]
    public void Looking_and_finishing_paid_orders_still_work(string method, string path) =>
        Assert.False(BillingGate.BlocksRequest(With("false"), method, path));
}
