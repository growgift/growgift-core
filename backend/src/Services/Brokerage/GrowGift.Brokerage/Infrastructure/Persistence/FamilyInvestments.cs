using Microsoft.EntityFrameworkCore;

namespace GrowGift.Brokerage.Infrastructure.Persistence;

/// <summary>
/// An order placed for someone in the family. A record of what was ordered and for whom; it isn't a holding, so
/// selling doesn't change it.
/// </summary>
public sealed class FamilyInvestment
{
    public Guid UserId { get; init; }
    public string IdempotencyKey { get; init; } = default!;
    public Guid MemberId { get; init; }
    public string MemberType { get; init; } = default!;
    public string MemberName { get; init; } = default!;
    public string Symbol { get; init; } = default!;
    public decimal AmountAud { get; init; }
    public string State { get; init; } = default!;
    public string? OrderRef { get; init; }
    public DateTimeOffset CreatedAtUtc { get; init; }
}

public interface IFamilyInvestmentLog
{
    Task AddAsync(FamilyInvestment investment, CancellationToken ct);
    Task<IReadOnlyList<FamilyInvestment>> ListAsync(Guid userId, CancellationToken ct);
}

public sealed class FamilyInvestmentLog(BrokerageDbContext db) : IFamilyInvestmentLog
{
    public async Task AddAsync(FamilyInvestment investment, CancellationToken ct)
    {
        // A repeated request is the same order, so it is recorded once.
        if (await db.FamilyInvestments.AnyAsync(i => i.UserId == investment.UserId && i.IdempotencyKey == investment.IdempotencyKey, ct)) return;
        db.FamilyInvestments.Add(investment);
        await db.SaveChangesAsync(ct);
    }

    public async Task<IReadOnlyList<FamilyInvestment>> ListAsync(Guid userId, CancellationToken ct) =>
        await db.FamilyInvestments.AsNoTracking().Where(i => i.UserId == userId)
            .OrderByDescending(i => i.CreatedAtUtc).Take(50).ToListAsync(ct);
}
