using System.Text.Json;
using GrowGift.Brokerage.Infrastructure.ViewTrade.Onboarding;
using Xunit;

namespace GrowGift.Brokerage.Tests;

public class OptionAnswerTests
{
    private static string Sent(bool multipleAnswers) => JsonSerializer.Serialize(
        new QuestionConfigEntry(1, "q", 1, "checkbox", null, null, "", false, multipleAnswers, [new(27147, "Yes")])
            .OptionAnswer(27147));

    [Fact]
    public void A_single_answer_checkbox_is_a_plain_option_id() => Assert.Equal("\"27147\"", Sent(false));

    [Fact]
    public void A_checkbox_allowing_several_answers_is_a_list() => Assert.Equal("[{\"data\":\"27147\"}]", Sent(true));
}
