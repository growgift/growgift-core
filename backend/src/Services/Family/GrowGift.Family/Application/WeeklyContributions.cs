using GrowGift.Family.Api;
using GrowGift.Family.Domain;
using GrowGift.Family.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GrowGift.Family.Application;

/// <summary>Adds each jar's weekly amount when its day arrives, including any missed while the service was off.</summary>
public sealed class WeeklyContributions(IServiceScopeFactory scopes, ILogger<WeeklyContributions> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(15));
        do
        {
            try { await RunAsync(ct); }
            catch (Exception ex) when (ex is not OperationCanceledException) { logger.LogError(ex, "Couldn't add weekly jar amounts"); }
        }
        while (await timer.WaitForNextTickAsync(ct));
    }

    private async Task RunAsync(CancellationToken ct)
    {
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<FamilyDbContext>();
        var today = ChoreTask.Today();
        var children = await db.JarGoals.Where(g => g.WeeklyAud > 0 && g.NextWeeklyDate <= today)
            .Select(g => g.ChildId)
            .Union(db.GoalJars.Where(g => g.WeeklyAud > 0 && g.NextWeeklyDate <= today).Select(g => g.ChildId))
            .ToListAsync(ct);
        foreach (var childId in children)
            // Under the same lock as investing, so money is never added and taken at once.
            await JarEndpoints.OneAtATime(db, childId, async () =>
            {
                var wallet = await db.Wallets.Include("_ledger").FirstOrDefaultAsync(w => w.ChildId == childId, ct);
                if (wallet is not null)
                    foreach (var goal in await db.JarGoals.Where(g => g.ChildId == childId).ToListAsync(ct))
                        goal.AddDue(wallet, today);
                foreach (var goal in await db.GoalJars.Where(g => g.ChildId == childId).ToListAsync(ct))
                    goal.AddDue(today);
                await db.SaveChangesAsync(ct);
                return true;
            }, ct);
    }
}
