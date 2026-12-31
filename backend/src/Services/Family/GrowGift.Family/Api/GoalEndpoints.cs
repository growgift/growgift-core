using System.Security.Claims;
using System.Text.RegularExpressions;
using GrowGift.Family.Domain;
using GrowGift.Family.Infrastructure.Persistence;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace GrowGift.Family.Api;

/// <summary>Jar goals (set by a parent, seen by the child) and the child's lesson progress.</summary>
public static partial class GoalEndpoints
{
    public sealed record GoalRequest(string? Name, decimal? TargetAud, decimal WeeklyAud);

    [GeneratedRegex("^[a-z0-9-]{1,40}$")]
    private static partial Regex LessonIdShape();

    private static IResult Problem(int status, string code, string message) =>
        Results.Json(new { error = new { code, message } }, statusCode: status);

    private static Guid Caller(ClaimsPrincipal user) => Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);

    /// <summary>
    /// Whether these jars are the caller's business: their own, or those of a child who is the caller or in their family.
    /// </summary>
    private static async Task<bool> Visible(Guid childId, ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct)
    {
        var caller = Caller(user);
        if (childId == caller) return true;
        var child = await db.Children.AsNoTracking().FirstOrDefaultAsync(c => c.Id == childId, ct);
        if (child is null) return false;
        if (child.ChildLoginUserId == caller || child.FamilyId == caller) return true;
        return await db.Partners.AnyAsync(p => p.UserId == caller && p.FamilyId == child.FamilyId, ct);
    }

    internal static object Goals(IEnumerable<JarGoal> goals) => goals.Select(g => new
    {
        jar = g.Jar.ToString(),
        name = g.Name,
        targetAud = g.TargetAud,
        weeklyAud = g.WeeklyAud,
        nextWeeklyDate = g.NextWeeklyDate,
        photoVersion = g.PhotoAtUtc?.ToUnixTimeMilliseconds()
    });

    public static void Map(WebApplication app)
    {
        var v1 = app.MapGroup("/api/v1");

        v1.MapPut("/children/{childId:guid}/goals/{jar}", async (Guid childId, JarKind jar, [FromBody] GoalRequest body,
            ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) =>
        {
            if (!Enum.IsDefined(jar) || !await Visible(childId, user, db, ct))
                return Problem(404, "child.not_found", "That child isn't in your family.");
            var goal = await db.JarGoals.FirstOrDefaultAsync(g => g.ChildId == childId && g.Jar == jar, ct);
            if (goal is null) db.JarGoals.Add(goal = JarGoal.For(childId, jar));
            var set = goal.Set(body.Name, body.TargetAud, body.WeeklyAud, ChoreTask.Today());
            if (set.IsFailure) return Problem(400, set.Error.Code, set.Error.Message);
            if (childId == Caller(user)) await JarEndpoints.EnsureOwnWallet(db, childId, ct);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        }).RequireAuthorization("Parent");

        v1.MapPut("/children/{childId:guid}/goals/{jar}/photo", async (Guid childId, JarKind jar, HttpRequest request,
            ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) =>
        {
            if (!Enum.IsDefined(jar) || !await Visible(childId, user, db, ct))
                return Problem(404, "child.not_found", "That child isn't in your family.");
            using var buffer = new MemoryStream();
            var chunk = new byte[64 * 1024];
            int read;
            while ((read = await request.Body.ReadAsync(chunk, ct)) > 0)
            {
                buffer.Write(chunk, 0, read);
                if (buffer.Length > ChorePhoto.MaxBytes) return Problem(400, "photo.too_large", "That photo is too big.");
            }
            if (ChorePhoto.CleanJpeg(buffer.ToArray()) is not { } jpeg)
                return Problem(400, "photo.not_a_photo", "That file isn't a photo we can use.");

            var goal = await db.JarGoals.FirstOrDefaultAsync(g => g.ChildId == childId && g.Jar == jar, ct);
            if (goal is null) db.JarGoals.Add(goal = JarGoal.For(childId, jar));
            var photo = await db.JarGoalPhotos.FirstOrDefaultAsync(p => p.ChildId == childId && p.Jar == jar, ct);
            if (photo is null) db.JarGoalPhotos.Add(JarGoalPhoto.For(childId, jar, jpeg));
            else photo.Replace(jpeg);
            goal.PhotoChanged(DateTimeOffset.UtcNow);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        }).RequireAuthorization("Parent");

        v1.MapGet("/children/{childId:guid}/goals/{jar}/photo", async (Guid childId, JarKind jar,
            ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) =>
        {
            if (!await Visible(childId, user, db, ct)) return Results.NotFound();
            var photo = await db.JarGoalPhotos.AsNoTracking().FirstOrDefaultAsync(p => p.ChildId == childId && p.Jar == jar, ct);
            return photo is null ? Results.NotFound() : Results.Bytes(photo.Data, "image/jpeg");
        }).RequireAuthorization("ChildReadOnly");

        // The child passed a lesson's quiz. No money is involved, so their own login records it.
        v1.MapPut("/me/lessons/{lessonId}", async (string lessonId, ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) =>
        {
            var caller = Caller(user);
            var child = await db.Children.AsNoTracking().FirstOrDefaultAsync(c => c.ChildLoginUserId == caller, ct);
            if (child is null || !LessonIdShape().IsMatch(lessonId)) return Results.NotFound();
            var done = await db.Lessons.Where(l => l.ChildId == child.Id).Select(l => l.LessonId).ToListAsync(ct);
            if (!done.Contains(lessonId) && done.Count < 50)
            {
                db.Lessons.Add(LessonProgress.Done(child.Id, lessonId));
                await db.SaveChangesAsync(ct);
            }
            return Results.NoContent();
        }).RequireAuthorization("Child");
    }
}
