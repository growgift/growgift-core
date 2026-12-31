namespace GrowGift.Brokerage.Infrastructure.ViewTrade.Onboarding;

public sealed record QuestionOption(int OptionId, string Label);

public sealed record QuestionConfigEntry(
    int QuestionId,
    string SystemIdentifier,
    int TypeId,
    string TypeName,
    int? SectionId,
    string? SectionName,
    string QuestionLabel,
    bool IsOptional,
    bool MultipleAnswers,
    IReadOnlyList<QuestionOption>? Options
)
{
    /// <summary>
    /// The "data" for one chosen option. ViewTrade takes a list ([{"data":"27053"}]) only for questions that allow
    /// several answers, and a plain id otherwise - also for a checkbox. The wrong shape is accepted with a 200 and
    /// silently dropped, then reported as "required" when the application is submitted.
    /// </summary>
    public object OptionAnswer(int optionId) =>
        MultipleAnswers ? new object[] { new { data = optionId.ToString() } } : optionId.ToString();
}
