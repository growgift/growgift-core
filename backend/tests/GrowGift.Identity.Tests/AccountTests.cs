using GrowGift.Identity.Domain;
using Xunit;

namespace GrowGift.Identity.Tests;

public class AccountTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 28, 3, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Today = new(2026, 12, 28);

    private static User NewUser() => User.Register("a@example.com", "old-hash", UserRole.Buyer).Value;

    [Fact] public void Personal_details_are_trimmed_and_kept()
    {
        var user = NewUser();
        Assert.True(user.SetPersonalDetails(" Sam ", "Lee", "0400 000 000", new DateOnly(1990, 5, 1), Today).IsSuccess);
        Assert.Equal("Sam", user.FirstName);
        Assert.Equal("0400 000 000", user.Phone);
        Assert.Equal(new DateOnly(1990, 5, 1), user.DateOfBirth);
    }

    [Theory]
    [InlineData("12", "1990-05-01")]
    [InlineData("not a phone 12345678", "1990-05-01")]
    [InlineData("0400000000", "2015-01-01")]
    [InlineData("0400000000", "1890-01-01")]
    public void Bad_phone_or_date_of_birth_is_refused(string phone, string dob)
    {
        var user = NewUser();
        Assert.True(user.SetPersonalDetails("Sam", "Lee", phone, DateOnly.Parse(dob), Today).IsFailure);
        Assert.Null(user.FirstName);
    }

    [Fact] public void A_reset_link_works_once()
    {
        var user = NewUser();
        Assert.True(user.StartPasswordReset("AB", Now));
        Assert.True(user.ResetPassword("AB", "new-hash", Now.AddMinutes(5)).IsSuccess);
        Assert.Equal("new-hash", user.PasswordHash);
        Assert.True(user.ResetPassword("AB", "other-hash", Now.AddMinutes(6)).IsFailure);
    }

    [Fact] public void A_reset_link_expires_and_must_match()
    {
        var user = NewUser();
        user.StartPasswordReset("AB", Now);
        Assert.True(user.ResetPassword("CD", "new-hash", Now).IsFailure);
        Assert.True(user.ResetPassword("AB", "new-hash", Now + User.PasswordResetLifetime).IsFailure);
        Assert.Equal("old-hash", user.PasswordHash);
    }

    [Fact] public void Reset_links_are_not_sent_back_to_back()
    {
        var user = NewUser();
        Assert.True(user.StartPasswordReset("AB", Now));
        Assert.False(user.StartPasswordReset("CD", Now.AddSeconds(30)));
        Assert.True(user.StartPasswordReset("EF", Now.AddMinutes(3)));
    }

    [Fact] public void Changing_the_password_cancels_reset_links_and_older_sessions()
    {
        var user = NewUser();
        user.StartPasswordReset("AB", Now);
        user.ChangePassword("new-hash", Now);
        Assert.True(user.ResetPassword("AB", "x", Now).IsFailure);
        Assert.True(user.IsTokenStale(Now.AddSeconds(-1).UtcDateTime));
        Assert.False(user.IsTokenStale(Now.UtcDateTime));
    }

    [Fact] public void A_childs_pin_login_cannot_be_reset_by_email()
    {
        var child = User.RegisterChildLogin("123456", "pin-hash").Value;
        Assert.False(child.StartPasswordReset("AB", Now));
    }
}
