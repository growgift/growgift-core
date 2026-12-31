using GrowGift.Brokerage.Infrastructure.ViewTrade.Onboarding;
using Xunit;

namespace GrowGift.Brokerage.Tests;

public class SubmissionIssuesTests
{
    private static string? Identifier(int id) => id switch { 27178 => "ftin", 27208 => "edocs", _ => null };

    [Fact]
    public void Refused_answers_are_listed_by_question_and_kind() =>
        Assert.Equal(
            [new SubmissionIssue("ftin", "required"), new SubmissionIssue("edocs", "invalid")],
            SubmissionIssues.From(
                """{"messages":{"27178":["Question 'x' is required"],"27208":["Bad value"],"9":["?"]}}""", Identifier));

    [Fact]
    public void A_refused_registration_names_the_field() =>
        Assert.Equal(
            [new SubmissionIssue("applicant.primary.phone.mobile", "invalid")],
            SubmissionIssues.From(
                """{"errors":[{"code":6000,"description":"Invalid request: phone: must be a valid E164 number."}]}""",
                Identifier));

    [Theory]
    [InlineData("<html>502</html>")]
    [InlineData("[]")]
    [InlineData("{\"messages\":\"no\"}")]
    public void Anything_else_gives_no_issues(string body) => Assert.Empty(SubmissionIssues.From(body, Identifier));
}
