using GrowGift.SharedKernel.Results;

namespace GrowGift.Family.Domain;

/// <summary>
/// Something a child is saving for, held in its own jar beside the three standard ones. It buys into one share,
/// index or ETF. Like all jar money the balance is a record only, until a parent invests it.
/// </summary>
public sealed class GoalJar
{
    public const int MaxPerChild = 12;

    private GoalJar() { }

    public Guid Id { get; private set; }
    public Guid ChildId { get; private set; }
    public JarKind Jar { get; private set; }
    public string Symbol { get; private set; } = default!;
    public string Name { get; private set; } = default!;
    /// <summary>Null only for a goal carried over from when goals sat on the three jars with a photo alone.</summary>
    public decimal? TargetAud { get; private set; }
    public decimal WeeklyAud { get; private set; }
    public DateOnly? NextWeeklyDate { get; private set; }
    public decimal BalanceAud { get; private set; }
    public DateTimeOffset? PhotoAtUtc { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static GoalJar New(Guid childId) => new() { Id = Guid.NewGuid(), ChildId = childId, CreatedAtUtc = DateTimeOffset.UtcNow };

    public Result Set(string? name, JarKind jar, string? symbol, decimal? targetAud, decimal weeklyAud, DateOnly today)
    {
        name = name?.Trim();
        if (string.IsNullOrEmpty(name) || name.Length > 60)
            return Result.Failure(Error.Validation("goal.name", "Give the goal a name of up to 60 characters."));
        if (!Enum.IsDefined(jar) || JarCatalog.Find(jar, symbol) is not { } option)
            return Result.Failure(Error.Validation("goal.choice", "Pick one of the listed shares, indices or ETFs."));
        // Money already saved came from, and can go back to, one of the three jars; it mustn't hop between them.
        if (BalanceAud > 0 && jar != Jar)
            return Result.Failure(Error.Validation("goal.has_money", "Move the money back to its jar before changing the type."));
        if (targetAud is not { } target || target <= 0 || target > JarGoal.MaxTargetAud)
            return Result.Failure(Error.Validation("goal.target", $"The goal amount must be between $1 and ${JarGoal.MaxTargetAud:N0}."));
        if (weeklyAud < 0 || weeklyAud > JarGoal.MaxWeeklyAud || decimal.Round(weeklyAud, 2) != weeklyAud)
            return Result.Failure(Error.Validation("goal.weekly", $"The weekly amount must be in dollars and cents, up to ${JarGoal.MaxWeeklyAud:N0}."));

        Name = name;
        Jar = jar;
        Symbol = option.Symbol;
        TargetAud = target;
        if (weeklyAud == 0) NextWeeklyDate = null;
        else NextWeeklyDate ??= today.AddDays(7);
        WeeklyAud = weeklyAud;
        return Result.Success();
    }

    public int AddDue(DateOnly today)
    {
        var added = 0;
        while (WeeklyAud > 0 && NextWeeklyDate is { } due && due <= today)
        {
            BalanceAud += WeeklyAud;
            NextWeeklyDate = due.AddDays(7);
            added++;
        }
        return added;
    }

    public void Add(decimal amountAud) => BalanceAud += amountAud;

    public Result Take(decimal amountAud)
    {
        if (amountAud > BalanceAud) return Result.Failure(Error.Validation("goal.insufficient", "There isn't that much in this goal."));
        BalanceAud -= amountAud;
        return Result.Success();
    }

    /// <summary>Moves money from the matching jar into this goal, or back again when the amount is negative.</summary>
    public Result Move(ChildWallet wallet, decimal amountAud)
    {
        if (amountAud == 0 || decimal.Round(amountAud, 2) != amountAud || Math.Abs(amountAud) > JarGoal.MaxTargetAud)
            return Result.Failure(Error.Validation("goal.amount", "Enter an amount in dollars and cents."));
        var money = SharedKernel.Domain.Money.Of(Math.Abs(amountAud), wallet.Currency);
        if (amountAud > 0)
        {
            var taken = wallet.Withdraw(Jar, money, $"goal:{Id}");
            if (taken.IsFailure) return taken;
            Add(amountAud);
        }
        else
        {
            var taken = Take(-amountAud);
            if (taken.IsFailure) return taken;
            wallet.Return(Jar, money, $"goal-back:{Id}");
        }
        return Result.Success();
    }

    public void PhotoChanged(DateTimeOffset at) => PhotoAtUtc = at;
}

public sealed class GoalJarPhoto
{
    private GoalJarPhoto() { }

    public Guid GoalId { get; private set; }
    public byte[] Data { get; private set; } = default!;

    public static GoalJarPhoto For(Guid goalId, byte[] jpeg) => new() { GoalId = goalId, Data = jpeg };

    public void Replace(byte[] jpeg) => Data = jpeg;
}
