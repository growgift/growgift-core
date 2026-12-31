using GrowGift.SharedKernel.Results;

namespace GrowGift.Family.Domain;

public sealed record JarOption(string Symbol, string Name, string About);

/// <summary>
/// What a parent can pick for each jar. A curated list, not a live ranking. An index can't be bought itself, so the
/// Indices jar lists each index with the fund that tracks it.
/// </summary>
public static class JarCatalog
{
    private static readonly IReadOnlyDictionary<JarKind, JarOption[]> All = new Dictionary<JarKind, JarOption[]>
    {
        [JarKind.Shares] =
        [
            new("NVDA", "NVIDIA", "Chips that power AI"),
            new("AAPL", "Apple", "iPhones and iPads"),
            new("MSFT", "Microsoft", "Windows, Xbox and Minecraft"),
            new("GOOGL", "Alphabet", "Google and YouTube"),
            new("AMZN", "Amazon", "Online shopping and cloud"),
            new("META", "Meta", "Instagram and WhatsApp"),
            new("AVGO", "Broadcom", "Chips and software"),
            new("TSLA", "Tesla", "Electric cars and batteries"),
            new("LLY", "Eli Lilly", "Medicines"),
            new("JPM", "JPMorgan Chase", "Banking")
        ],
        [JarKind.Indices] =
        [
            new("VOO", "S&P 500", "500 large US companies (VOO)"),
            new("QQQ", "Nasdaq 100", "100 large Nasdaq companies (QQQ)"),
            new("DIA", "Dow Jones", "30 well-known US companies (DIA)"),
            new("IWM", "Russell 2000", "2,000 smaller US companies (IWM)"),
            new("VTI", "US Total Market", "Almost every US company (VTI)")
        ],
        [JarKind.Etfs] =
        [
            new("VT", "Vanguard Total World Stock", "Companies from around the world"),
            new("VXUS", "Vanguard Total International", "Companies outside the US"),
            new("SCHD", "Schwab US Dividend Equity", "Companies that pay dividends"),
            new("VUG", "Vanguard Growth", "Faster-growing US companies"),
            new("XLK", "Technology Select Sector SPDR", "Technology companies"),
            new("SOXX", "iShares Semiconductor", "Chip makers"),
            new("XLV", "Health Care Select Sector SPDR", "Health companies"),
            new("BND", "Vanguard Total Bond Market", "Bonds, which usually move less than shares")
        ]
    };

    public static IReadOnlyList<JarOption> For(JarKind jar) => All[jar];

    public static JarOption? Find(JarKind jar, string? symbol) =>
        All.TryGetValue(jar, out var options)
            ? options.FirstOrDefault(o => string.Equals(o.Symbol, symbol, StringComparison.OrdinalIgnoreCase))
            : null;
}

/// <summary>The parent's pick for one of a child's jars.</summary>
public sealed class JarChoice
{
    private JarChoice() { }

    public Guid ChildId { get; private set; }
    public JarKind Jar { get; private set; }
    public string Symbol { get; private set; } = default!;

    public static JarChoice Create(Guid childId, JarKind jar, string symbol) => new() { ChildId = childId, Jar = jar, Symbol = symbol };

    public void Change(string symbol) => Symbol = symbol;
}

public static class InvestmentState
{
    /// <summary>Money is out of the jar; the order's result isn't recorded yet.</summary>
    public const string Placing = "placing";
    public const string Ordered = "ordered";
    /// <summary>ViewTrade may or may not have the order: the money stays out of the jar until someone checks.</summary>
    public const string Unconfirmed = "unconfirmed";
    /// <summary>Definitely no order: the money went back into the jar.</summary>
    public const string NotPlaced = "not_placed";
}

/// <summary>One jar's money turned into one order. The orders made by one click share a batch id.</summary>
public sealed class JarInvestment
{
    private JarInvestment() { }

    public Guid Id { get; private set; }
    public Guid BatchId { get; private set; }
    public Guid ChildId { get; private set; }
    public JarKind Jar { get; private set; }
    public string Symbol { get; private set; } = default!;
    public decimal AmountAud { get; private set; }
    /// <summary>Set when the money came from a goal jar rather than one of the three.</summary>
    public Guid? GoalId { get; private set; }
    public string State { get; private set; } = InvestmentState.Placing;
    public string? OrderRef { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static JarInvestment Start(Guid batchId, Guid childId, JarKind jar, string symbol, decimal amountAud, Guid? goalId = null) =>
        new()
        {
            Id = Guid.NewGuid(), BatchId = batchId, ChildId = childId, Jar = jar, Symbol = symbol,
            AmountAud = amountAud, GoalId = goalId, CreatedAtUtc = DateTimeOffset.UtcNow
        };

    /// <summary>Records what happened to the order, once. True when the money must go back into the jar.</summary>
    public bool Settle(string state, string? orderRef)
    {
        if (State != InvestmentState.Placing) return false;
        if (state is not (InvestmentState.Ordered or InvestmentState.Unconfirmed or InvestmentState.NotPlaced)) return false;
        State = state;
        OrderRef = orderRef is { Length: > 100 } ? orderRef[..100] : orderRef;
        return state == InvestmentState.NotPlaced;
    }
}

public static class JarInvesting
{
    /// <summary>The three jars together must hold at least this before real shares can be bought.</summary>
    public const decimal MinTotalAud = 50m;
    /// <summary>The most one order may be, matching the ordinary Buy limit.</summary>
    public const decimal MaxPerJarAud = 4_500m;

    public sealed record Line(JarKind Jar, string Symbol, decimal AmountAud);

    /// <summary>One goal jar, bought into its own pick once it holds the minimum by itself.</summary>
    public static Result<Line> PlanGoal(GoalJar goal)
    {
        var amount = decimal.Floor(goal.BalanceAud * 100m) / 100m;
        return amount < MinTotalAud
            ? Result.Failure<Line>(Error.Validation("jar.below_minimum", $"This goal needs A${MinTotalAud:N0} in it before real shares can be bought."))
            : Result.Success(new Line(goal.Jar, goal.Symbol, Math.Min(amount, MaxPerJarAud)));
    }

    /// <summary>Every jar with money in it, bought together into the parent's pick for it.</summary>
    public static Result<IReadOnlyList<Line>> Plan(ChildWallet wallet, IReadOnlyCollection<JarChoice> choices)
    {
        var balances = Enum.GetValues<JarKind>()
            .Select(j => (Jar: j, Amount: decimal.Floor(wallet.BalanceOf(j).Amount * 100m) / 100m))
            .ToList();
        if (balances.Sum(b => b.Amount) < MinTotalAud)
            return Result.Failure<IReadOnlyList<Line>>(Error.Validation("jar.below_minimum",
                $"The jars need A${MinTotalAud:N0} between them before real shares can be bought."));

        var lines = new List<Line>();
        foreach (var (jar, amount) in balances.Where(b => b.Amount > 0))
        {
            var symbol = choices.FirstOrDefault(c => c.Jar == jar)?.Symbol;
            if (symbol is null || JarCatalog.Find(jar, symbol) is null)
                return Result.Failure<IReadOnlyList<Line>>(Error.Validation("jar.no_choice", "Choose what each jar buys first."));
            lines.Add(new Line(jar, symbol, Math.Min(amount, MaxPerJarAud)));
        }
        return Result.Success<IReadOnlyList<Line>>(lines);
    }
}
