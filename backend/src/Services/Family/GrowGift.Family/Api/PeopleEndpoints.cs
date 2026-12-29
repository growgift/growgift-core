using System.Security.Claims;
using GrowGift.Family.Domain;
using GrowGift.Family.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GrowGift.Family.Api;

/// <summary>
/// The family tree and everyone's picture. A parent or partner sees the whole family; a child's login sees only
/// its own picture and can't change it.
/// </summary>
public static class PeopleEndpoints
{
    private static Guid Caller(ClaimsPrincipal user) => Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);

    private static async Task<Guid> FamilyOfAsync(Guid callerId, FamilyDbContext db, CancellationToken ct) =>
        (await db.Partners.AsNoTracking().FirstOrDefaultAsync(p => p.UserId == callerId, ct))?.FamilyId ?? callerId;

    private static IResult NotFound() =>
        Results.NotFound(new { error = new { code = "photo.not_found", message = "That picture wasn't found." } });

    /// <summary>The family head changes anyone's picture; a partner only their own.</summary>
    private static async Task<bool> MayChangeAsync(Guid personId, Guid callerId, Guid familyId, FamilyDbContext db, CancellationToken ct)
    {
        var head = callerId == familyId;
        if (personId == familyId) return head;
        if (head && await db.Children.AnyAsync(c => c.Id == personId && c.FamilyId == familyId, ct)) return true;
        return await db.Partners.AnyAsync(p => p.Id == personId && p.FamilyId == familyId && (head || p.UserId == callerId), ct);
    }

    public static void Map(IEndpointRouteBuilder app)
    {
        var people = app.MapGroup("/api/v1/children/people");

        people.MapGet("/", async (ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) =>
        {
            var callerId = Caller(user);
            var familyId = await FamilyOfAsync(callerId, db, ct);
            var children = await db.Children.AsNoTracking().Where(c => c.FamilyId == familyId).OrderBy(c => c.DateOfBirth).ToListAsync(ct);
            var partners = await db.Partners.AsNoTracking().Where(p => p.FamilyId == familyId).ToListAsync(ct);
            var photos = await db.ProfilePhotos.Where(p => p.FamilyId == familyId)
                .Select(p => new { p.PersonId, p.UploadedAtUtc }).ToDictionaryAsync(p => p.PersonId, p => p.UploadedAtUtc, ct);
            var head = callerId == familyId;

            object Person(Guid id, string role, string? name, bool isYou, bool canChange) => new
            {
                id, role, name, isYou, canChange,
                photoVersion = photos.TryGetValue(id, out var at) ? ProfilePhoto.Version(at) : (long?)null
            };

            return Results.Ok(new[] { Person(familyId, "owner", null, head, head) }
                .Concat(partners.Select(p => Person(p.Id, "partner", p.Email, p.UserId == callerId, head || p.UserId == callerId)))
                .Concat(children.Select(c => Person(c.Id, "child", c.DisplayName, false, head))));
        }).RequireAuthorization("Parent");

        people.MapGet("/{personId:guid}/photo", async (Guid personId, ClaimsPrincipal user, HttpResponse response,
            FamilyDbContext db, CancellationToken ct) =>
        {
            var callerId = Caller(user);
            if (user.HasClaim("role", "child"))
            {
                if (!await db.Children.AnyAsync(c => c.Id == personId && c.ChildLoginUserId == callerId, ct)) return NotFound();
            }
            var photo = await db.ProfilePhotos.AsNoTracking().FirstOrDefaultAsync(p => p.PersonId == personId, ct);
            if (photo is null) return NotFound();
            if (!user.HasClaim("role", "child") && photo.FamilyId != await FamilyOfAsync(callerId, db, ct)) return NotFound();
            response.Headers.CacheControl = "private, no-store";
            return Results.Bytes(photo.Data, "image/jpeg");
        }).RequireAuthorization("ChildReadOnly");

        people.MapPut("/{personId:guid}/photo", async (Guid personId, HttpRequest request, ClaimsPrincipal user,
            FamilyDbContext db, CancellationToken ct) =>
        {
            var callerId = Caller(user);
            var familyId = await FamilyOfAsync(callerId, db, ct);
            if (!await MayChangeAsync(personId, callerId, familyId, db, ct)) return NotFound();

            var buffer = new byte[ChorePhoto.MaxBytes + 1];
            var read = await request.Body.ReadAtLeastAsync(buffer, buffer.Length, throwOnEndOfStream: false, ct);
            var jpeg = read > ChorePhoto.MaxBytes ? null : ChorePhoto.CleanJpeg(buffer[..read]);
            if (jpeg is null)
                return Results.BadRequest(new { error = new { code = "photo.invalid", message = "That photo couldn't be used. Please try a different one." } });

            var photo = await db.ProfilePhotos.FirstOrDefaultAsync(p => p.PersonId == personId, ct);
            if (photo is null) db.ProfilePhotos.Add(ProfilePhoto.For(personId, familyId, jpeg));
            else photo.Replace(jpeg);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        }).RequireAuthorization("Parent");

        people.MapDelete("/{personId:guid}/photo", async (Guid personId, ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) =>
        {
            var callerId = Caller(user);
            var familyId = await FamilyOfAsync(callerId, db, ct);
            if (!await MayChangeAsync(personId, callerId, familyId, db, ct)) return NotFound();
            db.ProfilePhotos.RemoveRange(await db.ProfilePhotos.Where(p => p.PersonId == personId).ToListAsync(ct));
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        }).RequireAuthorization("Parent");
    }
}
