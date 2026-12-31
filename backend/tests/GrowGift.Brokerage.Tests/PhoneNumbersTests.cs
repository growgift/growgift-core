using GrowGift.Brokerage.Domain;
using Xunit;

namespace GrowGift.Brokerage.Tests;

public class PhoneNumbersTests
{
    [Theory]
    [InlineData("0412 345 678", "AUS")]
    [InlineData("0412-345-678", "AU")]
    [InlineData("412345678", null)]
    [InlineData("61412345678", "AUS")]
    [InlineData("+61 412 345 678", "AUS")]
    [InlineData("+61 (0)412 345 678", "AUS")]
    [InlineData("0061 412 345 678", "AUS")]
    public void Australian_numbers_become_E164(string typed, string? country) =>
        Assert.Equal("+61412345678", PhoneNumbers.ToE164(typed, country));

    [Fact]
    public void A_number_with_its_country_code_is_kept_whatever_the_home_country() =>
        Assert.Equal("+14155550123", PhoneNumbers.ToE164("+1 (415) 555-0123", "USA"));

    [Theory]
    [InlineData("", "AUS")]
    [InlineData("12345", "AUS")]
    [InlineData("phone 0412345678", "AUS")]
    [InlineData("0412+345678", "AUS")]
    [InlineData("0412345678", "NZL")]
    public void Unclear_numbers_are_refused(string typed, string country) =>
        Assert.Null(PhoneNumbers.ToE164(typed, country));
}
