using GrowGift.SharedKernel.Results;

namespace GrowGift.Family.Domain;

/// <summary>
/// What one jar is being saved for, and an optional weekly amount added to it. Like all jar money, the weekly amount
/// is a record only: nothing is bought until the parent invests the jars.
/// </summary>
public sealed class JarGoal
{
    public const decimal MaxTargetAud = 1_000_000m;
    public const decimal MaxWeeklyAud = 500m;

    private JarGoal() { }

    public Guid ChildId { get; private set; }
    public JarKind Jar { get; private set; }
    public string? Name { get; private set; }
    public decimal? TargetAud { get; private set; }
    public decimal WeeklyAud { get; private set; }
    /// <summary>When the next weekly amount is due; null while there isn't one.</summary>
    public DateOnly? NextWeeklyDate { get; private set; }
    /// <summary>Set when there is a photo (held separately, so lists don't load it).</summary>
    public DateTimeOffset? PhotoAtUtc { get; private set; }

    public static JarGoal For(Guid childId, JarKind jar) => new() { ChildId = childId, Jar = jar };

    public Result Set(string? name, decimal? targetAud, decimal weeklyAud, DateOnly today)
    {
        name = string.IsNullOrWhiteSpace(name) ? null : name.Trim();
        if (name is { Length: > 60 })
            return Result.Failure(Error.Validation("goal.name", "Keep the name to 60 characters."));
        if (targetAud is <= 0 or > MaxTargetAud)
            return Result.Failure(Error.Validation("goal.target", $"The goal amount must be between $1 and ${MaxTargetAud:N0}."));
        if (weeklyAud < 0 || weeklyAud > MaxWeeklyAud || decimal.Round(weeklyAud, 2) != weeklyAud)
            return Result.Failure(Error.Validation("goal.weekly", $"The weekly amount must be in dollars and cents, up to ${MaxWeeklyAud:N0}."));

        Name = name;
        TargetAud = targetAud;
        // Changing the amount keeps the day. Switching on starts in a week, so switching off and on can't add twice.
        if (weeklyAud == 0) NextWeeklyDate = null;
        else NextWeeklyDate ??= today.AddDays(7);
        WeeklyAud = weeklyAud;
        return Result.Success();
    }

    /// <summary>Adds every weekly amount that has fallen due to the child's jar. Returns how many were added.</summary>
    public int AddDue(ChildWallet wallet, DateOnly today)
    {
        var added = 0;
        while (WeeklyAud > 0 && NextWeeklyDate is { } due && due <= today)
        {
            wallet.Return(Jar, SharedKernel.Domain.Money.Of(WeeklyAud, wallet.Currency), $"weekly:{due:yyyy-MM-dd}");
            NextWeeklyDate = due.AddDays(7);
            added++;
        }
        return added;
    }

    public void PhotoChanged(DateTimeOffset at) => PhotoAtUtc = at;
}

public sealed class JarGoalPhoto
{
    private JarGoalPhoto() { }

    public Guid ChildId { get; private set; }
    public JarKind Jar { get; private set; }
    public byte[] Data { get; private set; } = default!;

    public static JarGoalPhoto For(Guid childId, JarKind jar, byte[] jpeg) => new() { ChildId = childId, Jar = jar, Data = jpeg };

    public void Replace(byte[] jpeg) => Data = jpeg;
}

public sealed class LessonProgress
{
    private LessonProgress() { }

    public Guid ChildId { get; private set; }
    public string LessonId { get; private set; } = default!;
    public DateTimeOffset CompletedAtUtc { get; private set; }

    public static LessonProgress Done(Guid childId, string lessonId) =>
        new() { ChildId = childId, LessonId = lessonId, CompletedAtUtc = DateTimeOffset.UtcNow };
}
