using System.Text.Json;
using System.Text.RegularExpressions;

namespace GrowGift.Brokerage.Infrastructure.ViewTrade.Onboarding;

/// <summary>One thing ViewTrade didn't accept. Field is our question identifier; Problem is "required" or "invalid".</summary>
public sealed record SubmissionIssue(string Field, string Problem);

/// <summary>
/// Reads which questions ViewTrade refused, so the applicant can be told what to fix. Only the question and the kind
/// of problem are passed on: ViewTrade's own wording stays in the log.
/// </summary>
public static partial class SubmissionIssues
{
    private static readonly Dictionary<string, string> RegistrationFields = new()
    {
        ["phone"] = "applicant.primary.phone.mobile",
        ["email"] = "applicant.primary.email.personal",
        ["first_name"] = "applicant.primary.name.first",
        ["last_name"] = "applicant.primary.name.last",
    };

    [GeneratedRegex(@"^Invalid request: (\w+):")]
    private static partial Regex RegistrationError();

    public static IReadOnlyList<SubmissionIssue> From(string responseBody, Func<int, string?> identifierFor)
    {
        var issues = new List<SubmissionIssue>();
        try
        {
            using var doc = JsonDocument.Parse(responseBody);
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object) return issues;

            // Application answers: {"messages":{"27208":["Question '...' is required"]}}
            if (root.TryGetProperty("messages", out var messages) && messages.ValueKind == JsonValueKind.Object)
                foreach (var m in messages.EnumerateObject())
                    if (int.TryParse(m.Name, out var id) && identifierFor(id) is { } field)
                        issues.Add(new(field, m.Value.ToString().Contains("is required") ? "required" : "invalid"));

            // Registration: {"errors":[{"description":"Invalid request: phone: must be a valid E164 number."}]}
            if (root.TryGetProperty("errors", out var errors) && errors.ValueKind == JsonValueKind.Array)
                foreach (var e in errors.EnumerateArray())
                    if (e.ValueKind == JsonValueKind.Object && e.TryGetProperty("description", out var d)
                        && RegistrationError().Match(d.GetString() ?? "") is { Success: true } match
                        && RegistrationFields.TryGetValue(match.Groups[1].Value, out var field))
                        issues.Add(new(field, "invalid"));
        }
        catch (JsonException)
        {
            // Not JSON (a gateway error page, say): the general message is all there is to show.
        }
        return issues.Distinct().ToList();
    }
}
