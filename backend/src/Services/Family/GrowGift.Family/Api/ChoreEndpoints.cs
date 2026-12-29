using System.Security.Claims;
using GrowGift.Family.Domain;
using GrowGift.Family.Infrastructure.Persistence;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace GrowGift.Family.Api;

/// <summary>What a child does with their chores, the photos, and the history both child and parents see.</summary>
public static class ChoreEndpoints
{
    public const int HistoryPageSize = 10;

    private static Guid Caller(ClaimsPrincipal user) => Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);

    /// <summary>The chore, only if it belongs to the signed-in child.</summary>
    private static async Task<ChoreTask?> OwnTaskAsync(Guid taskId, ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct)
    {
        var callerId = Caller(user);
        return await db.Tasks.FirstOrDefaultAsync(t => t.Id == taskId &&
            db.Children.Any(c => c.Id == t.ChildId && c.ChildLoginUserId == callerId), ct);
    }

    /// <summary>The child themselves, or a parent or partner in the child's family.</summary>
    private static async Task<bool> MaySeeAsync(Guid childId, ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct)
    {
        var callerId = Caller(user);
        var familyId = (await db.Partners.AsNoTracking().FirstOrDefaultAsync(p => p.UserId == callerId, ct))?.FamilyId ?? callerId;
        var isChild = user.HasClaim("role", "child");
        return await db.Children.AnyAsync(c => c.Id == childId &&
            (isChild ? c.ChildLoginUserId == callerId : c.FamilyId == familyId), ct);
    }

    private static IResult NotFound() =>
        Results.NotFound(new { error = new { code = "task.not_found", message = "That chore wasn't found." } });

    private static IResult Conflict(GrowGift.SharedKernel.Results.Error e) =>
        Results.Conflict(new { error = new { code = e.Code, message = e.Message } });

    public static void Map(IEndpointRouteBuilder app)
    {
        var v1 = app.MapGroup("/api/v1");

        v1.MapPost("/tasks/{taskId:guid}/submit", async (Guid taskId, ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) =>
        {
            var task = await OwnTaskAsync(taskId, user, db, ct);
            if (task is null) return NotFound();
            var hasPhoto = await db.Photos.AnyAsync(p => p.TaskId == taskId, ct);
            var done = task.SubmitForApproval(hasPhoto ? $"photo:{taskId}" : null);
            if (done.IsFailure) return Conflict(done.Error);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        }).RequireAuthorization("Child");

        v1.MapPost("/tasks/{taskId:guid}/reopen", async (Guid taskId, ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) =>
        {
            var task = await OwnTaskAsync(taskId, user, db, ct);
            if (task is null) return NotFound();
            var reopened = task.Reopen();
            if (reopened.IsFailure) return Conflict(reopened.Error);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        }).RequireAuthorization("Child");

        v1.MapPost("/tasks/{taskId:guid}/send-back", async (Guid taskId, ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) =>
        {
            var callerId = Caller(user);
            var task = await db.Tasks.FirstOrDefaultAsync(t => t.Id == taskId && t.CreatedByParentId == callerId, ct);
            if (task is null) return NotFound();
            var sent = task.SendBack(callerId);
            if (sent.IsFailure) return Conflict(sent.Error);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        }).RequireAuthorization("Parent");

        // Not done, or not wanted. A repeating chore carries on from its next date unless "stop" is set.
        v1.MapPost("/tasks/{taskId:guid}/cancel", async (Guid taskId, bool? stop, ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) =>
        {
            var callerId = Caller(user);
            var task = await db.Tasks.FirstOrDefaultAsync(t => t.Id == taskId && t.CreatedByParentId == callerId, ct);
            if (task is null) return NotFound();
            var upcoming = task.IsUpcoming(ChoreTask.Today());
            var cancelled = task.Cancel(callerId);
            if (cancelled.IsFailure) return Conflict(cancelled.Error);
            // A day that hasn't arrived can't be skipped, only the whole series stopped.
            if (stop != true && !upcoming && task.SpawnNextOccurrence() is { } next) db.Tasks.Add(next);
            try { await db.SaveChangesAsync(ct); }
            catch (DbUpdateConcurrencyException) { return Conflict(GrowGift.SharedKernel.Results.Error.Conflict("task.state", "This chore has already been dealt with.")); }
            return Results.NoContent();
        }).RequireAuthorization("Parent");

        v1.MapPut("/tasks/{taskId:guid}/photo", async (Guid taskId, HttpRequest request, ClaimsPrincipal user,
            FamilyDbContext db, CancellationToken ct) =>
        {
            var task = await OwnTaskAsync(taskId, user, db, ct);
            if (task is null) return NotFound();
            if (task.State is not (TaskState.Open or TaskState.Submitted))
                return Results.Conflict(new { error = new { code = "task.state", message = "This chore is finished, so its photo can't change." } });

            // Read at most one byte over the limit, whatever the request claims its length is.
            var buffer = new byte[ChorePhoto.MaxBytes + 1];
            var read = await request.Body.ReadAtLeastAsync(buffer, buffer.Length, throwOnEndOfStream: false, ct);
            var jpeg = read > ChorePhoto.MaxBytes ? null : ChorePhoto.CleanJpeg(buffer[..read]);
            if (jpeg is null)
                return Results.BadRequest(new { error = new { code = "photo.invalid", message = "That photo couldn't be used. Please try a different one." } });

            var photo = await db.Photos.FirstOrDefaultAsync(p => p.TaskId == taskId, ct);
            if (photo is null) db.Photos.Add(ChorePhoto.For(taskId, jpeg));
            else photo.Replace(jpeg);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        }).RequireAuthorization("Child");

        v1.MapGet("/tasks/{taskId:guid}/photo", async (Guid taskId, ClaimsPrincipal user, HttpResponse response,
            FamilyDbContext db, CancellationToken ct) =>
        {
            var task = await db.Tasks.AsNoTracking().FirstOrDefaultAsync(t => t.Id == taskId, ct);
            if (task is null || !await MaySeeAsync(task.ChildId, user, db, ct)) return NotFound();
            var photo = await db.Photos.AsNoTracking().FirstOrDefaultAsync(p => p.TaskId == taskId, ct);
            if (photo is null) return NotFound();
            response.Headers.CacheControl = "private, no-store";
            return Results.File(photo.Data, "image/jpeg");
        }).RequireAuthorization("ChildReadOnly");

        v1.MapGet("/children/{childId:guid}/chore-history", async (Guid childId, [FromQuery] int? page, ClaimsPrincipal user,
            FamilyDbContext db, CancellationToken ct) =>
        {
            if (!await MaySeeAsync(childId, user, db, ct)) return Results.Forbid();
            return await HistoryAsync(childId, page ?? 1, db, ct);
        }).RequireAuthorization("ChildReadOnly");

        // The child's own history: their login doesn't know their child id.
        v1.MapGet("/me/chore-history", async ([FromQuery] int? page, ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) =>
        {
            var callerId = Caller(user);
            var child = await db.Children.AsNoTracking().FirstOrDefaultAsync(c => c.ChildLoginUserId == callerId, ct);
            return child is null ? NotFound() : await HistoryAsync(child.Id, page ?? 1, db, ct);
        }).RequireAuthorization("Child");
    }

    /// <summary>Approved chores, newest first, ten to a page.</summary>
    private static async Task<IResult> HistoryAsync(Guid childId, int page, FamilyDbContext db, CancellationToken ct)
    {
        var approved = db.Tasks.AsNoTracking().Where(t => t.ChildId == childId && t.State == TaskState.Approved);
        var total = await approved.CountAsync(ct);
        var earned = await approved.SumAsync(t => t.Reward.Amount, ct);
        page = Math.Clamp(page, 1, Math.Max(1, (total + HistoryPageSize - 1) / HistoryPageSize));
        var items = await approved.OrderByDescending(t => t.ApprovedAtUtc).ThenBy(t => t.Id)
            .Skip((page - 1) * HistoryPageSize).Take(HistoryPageSize)
            .ToListAsync(ct);
        var ids = items.Select(t => t.Id).ToList();
        var withPhoto = await db.Photos.Where(p => ids.Contains(p.TaskId)).Select(p => p.TaskId).ToListAsync(ct);

        return Results.Ok(new
        {
            page,
            pageSize = HistoryPageSize,
            total,
            totalEarned = earned,
            items = items.Select(t => new
            {
                id = t.Id,
                title = t.Title,
                reward = t.Reward.Amount,
                approvedAtUtc = t.ApprovedAtUtc,
                hasPhoto = withPhoto.Contains(t.Id)
            })
        });
    }
}
