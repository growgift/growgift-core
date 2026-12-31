namespace GrowGift.Brokerage.Domain;

/// <summary>ViewTrade only accepts phone numbers in E.164 form ("+61412345678"); people type "0412 345 678".</summary>
public static class PhoneNumbers
{
    /// <summary>
    /// The number in E.164 form, or null when the country code can't be told from what was typed. A number
    /// without one is only read as Australian, and only for someone whose home address is in Australia.
    /// </summary>
    public static string? ToE164(string? raw, string? homeCountry)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        var typed = raw.Trim();
        if (typed.Any(c => !char.IsAsciiDigit(c) && !"+ -().".Contains(c))) return null;
        if (typed.LastIndexOf('+') > 0) return null;

        var digits = new string(typed.Where(char.IsAsciiDigit).ToArray());
        var international = typed.StartsWith('+');
        if (!international && digits.StartsWith("00")) (digits, international) = (digits[2..], true);

        if (!international)
        {
            var australian = string.IsNullOrEmpty(homeCountry)
                || homeCountry.Equals("AU", StringComparison.OrdinalIgnoreCase)
                || homeCountry.Equals("AUS", StringComparison.OrdinalIgnoreCase);
            if (!australian) return null;
            if (digits.Length == 10 && digits[0] == '0') digits = "61" + digits[1..];
            else if (digits.Length == 9 && digits[0] == '4') digits = "61" + digits;
            else if (!(digits.Length == 11 && digits.StartsWith("61"))) return null;
        }

        // "+61 (0)412 ..." - the leading 0 is only dialled inside Australia.
        if (digits.StartsWith("610")) digits = "61" + digits[3..];

        return digits.Length is >= 8 and <= 15 && digits[0] != '0' ? "+" + digits : null;
    }
}
