using System.Net.Http.Json;
using System.Security.Claims;
using GrowGift.Family.Application;
using GrowGift.Family.Domain;
using GrowGift.Family.Infrastructure.Persistence;
using GrowGift.SharedKernel.Domain;
using MediatR;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace GrowGift.Family.Api;

public static class FamilyEndpoints
{
    // A partner's own user id is never the family id their children are
    // stored under (that's always the master parent's own id — see
    // Child.Create's doc) — so any endpoint that needs "which family does
    // this caller belong to" has to check the Partners link first, falling
    // back to the caller's own id only when no such link exists. Every
    // family-scoped query below goes through this rather than comparing
    // against the raw caller id directly, which is exactly the gap that
    // meant a linked partner couldn't see their own family's children
    // before this existed.
    /// <summary>
    /// The family tree starts only once its owner is registered with the brokerage (an approved application). A linked
    /// partner is not the owner: the owner was already registered when they linked them.
    /// </summary>
    private static bool NeedsRegistration(ClaimsPrincipal user, Guid callerId, Guid familyId) =>
        familyId == callerId && user.FindFirstValue("kyc_status") != "approved";

    private static readonly object RegistrationRequiredBody = new
    {
        error = new
        {
            code = "family.registration_required",
            message = "Complete your own registration with our brokerage partner before adding people to your family."
        }
    };

    private static async Task<Guid> GetEffectiveFamilyIdAsync(Guid callerId, FamilyDbContext db, CancellationToken ct)
    {
        var partner = await db.Partners.AsNoTracking().FirstOrDefaultAsync(p => p.UserId == callerId, ct);
        return partner?.FamilyId ?? callerId;
    }

    /// <summary>
    /// Sends the parent their child's login code (never the PIN). True only if an email really went out; adding
    /// the child succeeds either way, and the code stays on the My Family page.
    /// </summary>
    private static async Task<bool> EmailLoginCodeAsync(string? email, string childName, string loginCode,
        IHttpClientFactory httpFactory, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(email)) return false;
        try
        {
            var response = await httpFactory.CreateClient("notifications")
                .PostAsJsonAsync("/internal/v1/notifications/child-login-ready", new { email, childName, loginCode }, ct);
            return response.IsSuccessStatusCode && (await response.Content.ReadFromJsonAsync<EmailResult>(ct))?.Delivered == true;
        }
        catch (Exception ex) when (ex is HttpRequestException or System.Text.Json.JsonException or TaskCanceledException)
        {
            return false;
        }
    }

    private sealed record EmailResult(bool Delivered);

    /// <summary>Whether any redeemed gift is in this child's name. Null when Gifting can't say.</summary>
    private static async Task<bool?> HasSharesAsync(Guid childId, IHttpClientFactory httpFactory, CancellationToken ct)
    {
        try
        {
            var response = await httpFactory.CreateClient("gifting").GetAsync($"/api/v1/internal/v1/gifts/for-child/{childId}", ct);
            if (!response.IsSuccessStatusCode) return null;
            var gifts = await response.Content.ReadFromJsonAsync<List<Ownership.Gift>>(ct);
            return gifts is null ? null : gifts.Count > 0;
        }
        catch (Exception ex) when (ex is HttpRequestException or System.Text.Json.JsonException
                                   || (ex is TaskCanceledException && !ct.IsCancellationRequested))
        {
            return null;
        }
    }

    /// <summary>Whether Brokerage holds a submitted account application for this child. Null when it can't say.</summary>
    private static async Task<bool?> HasAccountApplicationAsync(Guid childId, IHttpClientFactory httpFactory, IConfiguration config, CancellationToken ct)
    {
        if (!config.GetValue("ChildAccounts:Enabled", false)) return false;
        try
        {
            var response = await httpFactory.CreateClient("brokerage").GetAsync($"/internal/v1/child-accounts/{childId}", ct);
            if (!response.IsSuccessStatusCode) return null;
            return (await response.Content.ReadFromJsonAsync<ChildAccountState>(ct))?.HasApplication;
        }
        catch (Exception ex) when (ex is HttpRequestException or System.Text.Json.JsonException
                                   || (ex is TaskCanceledException && !ct.IsCancellationRequested))
        {
            return null;
        }
    }

    public static void Map(IEndpointRouteBuilder app)
    {
        var v1 = app.MapGroup("/api/v1");

        v1.MapPost("/children", async ([FromBody] CreateChildRequest body,
            ClaimsPrincipal user, FamilyDbContext db, IHttpClientFactory httpFactory, CancellationToken ct) =>
        {
            if (GrowGift.SharedKernel.Billing.BillingGate.IsBlocked(user))
                return Results.Json(GrowGift.SharedKernel.Billing.BillingGate.BlockedBody, statusCode: StatusCodes.Status402PaymentRequired);
            var callerId = Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var familyId = await GetEffectiveFamilyIdAsync(callerId, db, ct);
            if (NeedsRegistration(user, callerId, familyId))
                return Results.Json(RegistrationRequiredBody, statusCode: StatusCodes.Status403Forbidden);

            // Retry/refresh/double-click safety: the same name + date of birth
            // in the same family is the same child, not a new one. Returns the
            // existing record (and its login code) instead of creating a
            // duplicate child with a second Identity login.
            var wantedName = (body.DisplayName ?? "").Trim().ToLower();
            var existing = await db.Children.AsNoTracking().FirstOrDefaultAsync(c =>
                c.FamilyId == familyId && c.DateOfBirth == body.DateOfBirth &&
                c.DisplayName.ToLower() == wantedName, ct);
            if (existing is not null)
                return Results.Ok(new { childId = existing.Id, loginCode = existing.LoginCode, alreadyExisted = true });

            var child = Child.Create(familyId, callerId, body.DisplayName, body.DateOfBirth);
            if (child.IsFailure) return Results.BadRequest(new { error = new { code = child.Error.Code, message = child.Error.Message } });

            // The child's login is created in Identity, not here — Family
            // owns the family tree, Identity owns authentication, and this
            // is a synchronous internal call rather than an event because
            // the parent needs the generated login code back immediately
            // to write it down/share with the child (see User.RegisterChildLogin's
            // doc for why this reuses the plain email/password mechanism).
            var identity = httpFactory.CreateClient("identity");
            var accountResponse = await identity.PostAsJsonAsync("/api/v1/auth/internal/v1/child-accounts",
                new { pin = body.Pin }, ct);
            if (!accountResponse.IsSuccessStatusCode)
                return Results.Problem(statusCode: 502, detail: "Couldn't create the child's login right now — try again.");

            var account = await accountResponse.Content.ReadFromJsonAsync<ChildAccountResponse>(ct)
                ?? throw new InvalidOperationException("Empty child-account response from Identity.");
            child.Value.AttachReadOnlyLogin(account.UserId, account.LoginCode);

            child.Value.SetNames(body.FirstName, body.FamilyName, body.Nickname);
            db.Children.Add(child.Value);
            db.Wallets.Add(ChildWallet.Open(child.Value.Id, body.Currency ?? "AUD"));
            await db.SaveChangesAsync(ct);
            var emailed = await EmailLoginCodeAsync(user.FindFirstValue("email") ?? user.FindFirstValue(ClaimTypes.Email),
                child.Value.DisplayName, account.LoginCode, httpFactory, ct);
            return Results.Created($"/api/v1/children/{child.Value.Id}",
                new { childId = child.Value.Id, loginCode = account.LoginCode, emailed });
        }).RequireAuthorization("Parent");

        // A partner is an existing GrowGift account, found by email and
        // promoted to role=parent in Identity (see link-as-parent's own
        // doc) — not a new invite/signup flow. If they don't have an
        // account yet, this tells the caller so rather than silently
        // creating one with no password the person never set.
        v1.MapPost("/partners", async ([FromBody] AddPartnerRequest body,
            ClaimsPrincipal user, FamilyDbContext db, IHttpClientFactory httpFactory, CancellationToken ct) =>
        {
            if (GrowGift.SharedKernel.Billing.BillingGate.IsBlocked(user))
                return Results.Json(GrowGift.SharedKernel.Billing.BillingGate.BlockedBody, statusCode: StatusCodes.Status402PaymentRequired);
            var callerId = Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var familyId = await GetEffectiveFamilyIdAsync(callerId, db, ct);
            if (NeedsRegistration(user, callerId, familyId))
                return Results.Json(RegistrationRequiredBody, statusCode: StatusCodes.Status403Forbidden);

            var identity = httpFactory.CreateClient("identity");
            var linkResponse = await identity.PostAsJsonAsync("/api/v1/auth/internal/v1/users/link-as-parent",
                new { email = body.Email }, ct);
            if (linkResponse.StatusCode == System.Net.HttpStatusCode.NotFound)
                return Results.BadRequest(new { error = new { code = "partner.no_account", message = "No GrowGift account exists for that email yet — ask them to sign up first." } });
            if (!linkResponse.IsSuccessStatusCode)
                return Results.Problem(statusCode: 502, detail: "Couldn't link that account right now — try again.");

            var linked = await linkResponse.Content.ReadFromJsonAsync<LinkedUserResponse>(ct)
                ?? throw new InvalidOperationException("Empty link-as-parent response from Identity.");

            var partner = Partner.Create(familyId, linked.UserId, body.Email);
            if (partner.IsFailure) return Results.BadRequest(new { error = new { code = partner.Error.Code, message = partner.Error.Message } });

            db.Partners.Add(partner.Value);
            try
            {
                await db.SaveChangesAsync(ct);
            }
            catch (DbUpdateException)
            {
                // Unique index on Partners.UserId — that account is already
                // linked to a (possibly different) family.
                return Results.Conflict(new { error = new { code = "partner.already_linked", message = "That account is already linked to a family." } });
            }

            return Results.Created($"/api/v1/partners/{partner.Value.Id}", new { partnerId = partner.Value.Id });
        }).RequireAuthorization("Parent");

        // The whole tree in one call — self, partner (if any), and
        // children — for the family management page and the redemption
        // flow's "who is this for?" picker.
        v1.MapGet("/family", async (ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) =>
        {
            var callerId = Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var familyId = await GetEffectiveFamilyIdAsync(callerId, db, ct);

            var partners = await db.Partners.AsNoTracking().Where(p => p.FamilyId == familyId).ToListAsync(ct);
            var children = await db.Children.AsNoTracking().Where(c => c.FamilyId == familyId)
                .OrderBy(c => c.DisplayName).ToListAsync(ct);

            return Results.Ok(new
            {
                familyId,
                partners = partners.Select(p => new { p.Id, p.Email, p.AddedAtUtc }),
                children = children.Select(c => new
                {
                    c.Id,
                    c.DisplayName,
                    c.DateOfBirth,
                    loginCode = c.LoginCode,
                    ownershipTransferred = c.OwnershipTransferred
                })
            });
        }).RequireAuthorization("Parent");

        // Service-to-service (the Gateway refuses /internal/): is this child in that user's family?
        v1.MapGet("/internal/v1/children/{childId:guid}/member", async (Guid childId, Guid userId, FamilyDbContext db, CancellationToken ct) =>
        {
            var familyId = await GetEffectiveFamilyIdAsync(userId, db, ct);
            return Results.Ok(new { member = await db.Children.AnyAsync(c => c.Id == childId && c.FamilyId == familyId, ct) });
        });

        // Service-to-service: a child or partner of the family this user heads, for "who is this investment for?".
        v1.MapGet("/internal/v1/members/{memberId:guid}", async (Guid memberId, Guid userId, FamilyDbContext db, CancellationToken ct) =>
        {
            var child = await db.Children.AsNoTracking().FirstOrDefaultAsync(c => c.Id == memberId && c.ParentUserId == userId, ct);
            if (child is not null) return Results.Ok(new { type = "child", name = child.DisplayName });
            var partner = await db.Partners.AsNoTracking().FirstOrDefaultAsync(p => p.Id == memberId && p.FamilyId == userId, ct);
            return partner is null ? Results.NotFound() : Results.Ok(new { type = "partner", name = partner.Email });
        });

        // A forgotten PIN: the parent sets a new one. It also clears a lock caused by wrong guesses.
        v1.MapPut("/children/{childId:guid}/pin", async (Guid childId, [FromBody] ResetPinRequest body, ClaimsPrincipal user,
            FamilyDbContext db, IHttpClientFactory httpFactory, CancellationToken ct) =>
        {
            var callerId = Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var familyId = await GetEffectiveFamilyIdAsync(callerId, db, ct);
            var child = await db.Children.AsNoTracking().FirstOrDefaultAsync(c => c.Id == childId && c.FamilyId == familyId, ct);
            if (child?.ChildLoginUserId is not { } loginId)
                return Results.NotFound(new { error = new { code = "child.not_found", message = "That child isn't in your family." } });
            if (body.Pin is not { Length: >= 4 and <= 6 } pin || !pin.All(char.IsAsciiDigit))
                return Results.BadRequest(new { error = new { code = "child.pin", message = "The PIN must be 4 to 6 digits." } });

            var changed = await httpFactory.CreateClient("identity")
                .PutAsJsonAsync($"/api/v1/auth/internal/v1/child-accounts/{loginId}/pin", new { pin }, ct);
            return changed.IsSuccessStatusCode
                ? Results.NoContent()
                : Results.Json(new { error = new { code = "child.pin_not_changed", message = "Couldn't change the PIN right now. Please try again." } }, statusCode: 502);
        }).RequireAuthorization("Parent");

        // Removes a child who was added by mistake, along with their login and chores.
        v1.MapDelete("/children/{childId:guid}", async (Guid childId, ClaimsPrincipal user, FamilyDbContext db,
            IHttpClientFactory httpFactory, IConfiguration config, CancellationToken ct) =>
        {
            var callerId = Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var familyId = await GetEffectiveFamilyIdAsync(callerId, db, ct);
            var child = await db.Children.FirstOrDefaultAsync(c => c.Id == childId && c.FamilyId == familyId, ct);
            if (child is null) return Results.NotFound(new { error = new { code = "child.not_found", message = "That child isn't in your family." } });

            var wallets = await db.Wallets.Include("_ledger").Where(w => w.ChildId == childId).ToListAsync(ct);
            var goalMoney = await db.GoalJars.AnyAsync(g => g.ChildId == childId && g.BalanceAud > 0, ct);
            var allowed = ChildRemovalPolicy.Check(await HasSharesAsync(childId, httpFactory, ct), goalMoney || wallets.Any(w => w.Ledger.Count > 0),
                await HasAccountApplicationAsync(childId, httpFactory, config, ct));
            if (allowed.IsFailure) return Results.Conflict(new { error = new { code = allowed.Error.Code, message = allowed.Error.Message } });

            // The login goes first: if that fails nothing has changed, and a repeat is safe.
            if (child.ChildLoginUserId is { } loginId)
            {
                var deleted = await httpFactory.CreateClient("identity").DeleteAsync($"/api/v1/auth/internal/v1/child-accounts/{loginId}", ct);
                if (!deleted.IsSuccessStatusCode)
                    return Results.Json(new { error = new { code = "child.login_not_removed", message = "Couldn't remove the child's login right now. Please try again." } }, statusCode: 502);
            }

            db.Tasks.RemoveRange(await db.Tasks.Where(t => t.ChildId == childId).ToListAsync(ct));
            db.Wallets.RemoveRange(wallets);
            await db.JarChoices.Where(x => x.ChildId == childId).ExecuteDeleteAsync(ct);
            await db.JarGoals.Where(x => x.ChildId == childId).ExecuteDeleteAsync(ct);
            await db.JarGoalPhotos.Where(x => x.ChildId == childId).ExecuteDeleteAsync(ct);
            await db.GoalJars.Where(x => x.ChildId == childId).ExecuteDeleteAsync(ct); // photos cascade
            db.Children.Remove(child);
            db.ProfilePhotos.RemoveRange(await db.ProfilePhotos.Where(p => p.PersonId == childId).ToListAsync(ct));
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { removed = true });
        }).RequireAuthorization("Parent");

        // Unlinks a partner. Their own account, and anything in it, is untouched.
        v1.MapDelete("/partners/{partnerId:guid}", async (Guid partnerId, ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) =>
        {
            var callerId = Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var familyId = await GetEffectiveFamilyIdAsync(callerId, db, ct);
            var partner = await db.Partners.FirstOrDefaultAsync(p => p.Id == partnerId && p.FamilyId == familyId, ct);
            if (partner is null) return Results.NotFound(new { error = new { code = "partner.not_found", message = "That partner isn't in your family." } });
            if (callerId != familyId && callerId != partner.UserId)
                return Results.Json(new { error = new { code = "partner.not_allowed", message = "Only the main account holder can remove a partner." } }, statusCode: 403);

            db.Partners.Remove(partner);
            db.ProfilePhotos.RemoveRange(await db.ProfilePhotos.Where(p => p.PersonId == partnerId).ToListAsync(ct));
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { removed = true });
        }).RequireAuthorization("Parent");

        v1.MapPost("/tasks", async ([FromBody] CreateTaskRequest body,
            ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) =>
        {
            if (GrowGift.SharedKernel.Billing.BillingGate.IsBlocked(user))
                return Results.Json(GrowGift.SharedKernel.Billing.BillingGate.BlockedBody, statusCode: StatusCodes.Status402PaymentRequired);
            var callerId = Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var familyId = await GetEffectiveFamilyIdAsync(callerId, db, ct);
            var owned = await db.Children.AnyAsync(c => c.Id == body.ChildId && c.FamilyId == familyId, ct);
            if (!owned) return Results.Forbid();

            var task = ChoreTask.Create(body.ChildId, callerId, body.Title, body.Description,
                Money.Of(body.RewardAmount, body.Currency ?? "AUD"),
                body.DueDate, body.Recurrence, body.RequiresPhotoProof);
            if (task.IsFailure) return Results.BadRequest(new { error = new { code = task.Error.Code, message = task.Error.Message } });

            db.Tasks.Add(task.Value);
            await db.SaveChangesAsync(ct);
            return Results.Created($"/api/v1/tasks/{task.Value.Id}", new { taskId = task.Value.Id });
        }).RequireAuthorization("Parent");

        v1.MapPost("/tasks/{taskId:guid}/approve", async (Guid taskId,
            ClaimsPrincipal user, ISender sender, CancellationToken ct) =>
        {
            var parentId = Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var result = await sender.Send(new ApproveTaskCommand(taskId, parentId), ct);
            return result.IsFailure
                ? Results.Conflict(new { error = new { code = result.Error.Code, message = result.Error.Message } })
                : Results.NoContent();
        }).RequireAuthorization("Parent");

        // Parent dashboard: all children with jar balances and open/submitted
        // tasks, one round trip.
        v1.MapGet("/children", async (ClaimsPrincipal user, FamilyDbContext db,
            IHttpClientFactory httpFactory, IConfiguration config, CancellationToken ct) =>
        {
            var callerId = Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var familyId = await GetEffectiveFamilyIdAsync(callerId, db, ct);
            var children = await db.Children.Where(c => c.FamilyId == familyId)
                .OrderBy(c => c.DisplayName).ToListAsync(ct);
            var childIds = children.Select(c => c.Id).ToList();
            var wallets = await db.Wallets.Include("_ledger").Where(w => childIds.Contains(w.ChildId)).ToListAsync(ct);
            var tasks = await db.Tasks.Where(t => childIds.Contains(t.ChildId)
                && (t.State == TaskState.Open || t.State == TaskState.Submitted)).ToListAsync(ct);
            var taskIds = tasks.Select(t => t.Id).ToList();
            var withPhoto = await db.Photos.Where(p => taskIds.Contains(p.TaskId)).Select(p => p.TaskId).ToListAsync(ct);
            var choices = await db.JarChoices.AsNoTracking().Where(x => childIds.Contains(x.ChildId)).ToListAsync(ct);
            var investments = await db.JarInvestments.AsNoTracking().Where(x => childIds.Contains(x.ChildId)).ToListAsync(ct);

            var goals = await db.JarGoals.AsNoTracking().Where(x => childIds.Contains(x.ChildId)).ToListAsync(ct);
            var goalJars = await db.GoalJars.AsNoTracking().Where(x => childIds.Contains(x.ChildId)).ToListAsync(ct);
            var lessons = await db.Lessons.AsNoTracking().Where(x => childIds.Contains(x.ChildId)).ToListAsync(ct);
            var owned = new Dictionary<Guid, (List<Ownership.Item> Items, List<Ownership.Gift> Gifts, bool Complete)>();
            foreach (var id in childIds)
                owned[id] = await Ownership.ForChildAsync(id, investments.Where(x => x.ChildId == id), httpFactory, ct);

            var shares = new Dictionary<Guid, bool?>();
            var accounts = new Dictionary<Guid, bool?>();
            foreach (var id in childIds)
            {
                shares[id] = await HasSharesAsync(id, httpFactory, ct);
                accounts[id] = await HasAccountApplicationAsync(id, httpFactory, config, ct);
            }

            return Results.Ok(children.Select(c =>
            {
                var wallet = wallets.First(w => w.ChildId == c.Id);
                return new
                {
                    id = c.Id,
                    name = c.DisplayName,
                    dateOfBirth = c.DateOfBirth,
                    loginCode = c.LoginCode,
                    canRemove = ChildRemovalPolicy.Check(shares[c.Id], wallet.Ledger.Count > 0 || goalJars.Any(g => g.ChildId == c.Id && g.BalanceAud > 0), accounts[c.Id]).IsSuccess,
                    jars = JarEndpoints.Jars(wallet),
                    jarChoices = JarEndpoints.Choices(choices.Where(x => x.ChildId == c.Id)),
                    investments = JarEndpoints.History(investments.Where(x => x.ChildId == c.Id)),
                    goals = GoalEndpoints.Goals(goals.Where(x => x.ChildId == c.Id)),
                    goalJars = GoalEndpoints.GoalJars(goalJars.Where(x => x.ChildId == c.Id)),
                    lessonsDone = lessons.Where(x => x.ChildId == c.Id).Select(x => x.LessonId),
                    owned = owned[c.Id].Items,
                    ownedComplete = owned[c.Id].Complete,
                    pendingTasks = tasks.Where(t => t.ChildId == c.Id).Select(t => new
                    {
                        id = t.Id,
                        title = t.Title,
                        reward = t.Reward.Amount,
                        state = t.State.ToString(),
                        hasPhoto = withPhoto.Contains(t.Id),
                        sentBack = t.SentBackAtUtc != null,
                        dueDate = t.DueDate,
                        repeats = t.Recurrence != TaskRecurrence.OneTime, recurrence = t.Recurrence.ToString(),
                        upcoming = t.IsUpcoming(ChoreTask.Today())
                    })
                };
            }));
        }).RequireAuthorization("Parent");

        v1.MapGet("/children/{childId:guid}/jars", async (Guid childId,
            ClaimsPrincipal user, FamilyDbContext db, CancellationToken ct) =>
        {
            var callerId = Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var child = await db.Children.AsNoTracking().FirstOrDefaultAsync(c => c.Id == childId, ct);
            if (child is null) return Results.NotFound();

            // Covers three legitimate viewers: the child's own read-only
            // login, the master parent who created them, or a linked
            // partner in the same family — checked via family id rather
            // than the original ParentUserId so a partner isn't wrongly
            // excluded from a family they were actually added to.
            var callerFamilyId = await GetEffectiveFamilyIdAsync(callerId, db, ct);
            if (child.ChildLoginUserId != callerId && child.FamilyId != callerFamilyId) return Results.Forbid();

            var wallet = await db.Wallets.Include("_ledger").FirstAsync(w => w.ChildId == childId, ct);
            return Results.Ok(JarEndpoints.Jars(wallet));
        }).RequireAuthorization("ChildReadOnly");

        // A logged-in child's own dashboard, found via their login user id
        // rather than requiring a childId in the URL (which the child has
        // no way to know — their JWT only carries ChildLoginUserId, a
        // different id than Child.Id). One call for everything the
        // read-only view needs: jars, pending chores, and gifted shares
        // (via a call to Gifting, which has no concept of families at all
        // and so can't answer "what's this child's" on its own).
        v1.MapGet("/me/child-view", async (ClaimsPrincipal user, FamilyDbContext db,
            IHttpClientFactory httpFactory, CancellationToken ct) =>
        {
            var callerId = Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var child = await db.Children.AsNoTracking().FirstOrDefaultAsync(c => c.ChildLoginUserId == callerId, ct);
            if (child is null) return Results.NotFound(new { error = new { code = "child.not_found", message = "No child profile is linked to this login." } });

            var wallet = await db.Wallets.Include("_ledger").FirstAsync(w => w.ChildId == child.Id, ct);
            var tasks = await db.Tasks.AsNoTracking()
                .Where(t => t.ChildId == child.Id && (t.State == TaskState.Open || t.State == TaskState.Submitted))
                .ToListAsync(ct);
            var taskIds = tasks.Select(t => t.Id).ToList();
            var withPhoto = await db.Photos.Where(p => taskIds.Contains(p.TaskId)).Select(p => p.TaskId).ToListAsync(ct);

            // Not essential: jars and chores still show if Gifting or Brokerage is down.
            var investments = await db.JarInvestments.AsNoTracking().Where(x => x.ChildId == child.Id).ToListAsync(ct);
            var owned = await Ownership.ForChildAsync(child.Id, investments, httpFactory, ct);

            return Results.Ok(new
            {
                id = child.Id,
                name = child.DisplayName,
                photoVersion = (await db.ProfilePhotos.Where(p => p.PersonId == child.Id).Select(p => (DateTimeOffset?)p.UploadedAtUtc)
                    .FirstOrDefaultAsync(ct)) is { } at ? ProfilePhoto.Version(at) : (long?)null,
                jars = JarEndpoints.Jars(wallet),
                jarChoices = JarEndpoints.Choices(await db.JarChoices.AsNoTracking().Where(x => x.ChildId == child.Id).ToListAsync(ct)),
                investments = JarEndpoints.History(investments),
                goals = GoalEndpoints.Goals(await db.JarGoals.AsNoTracking().Where(x => x.ChildId == child.Id).ToListAsync(ct)),
                goalJars = GoalEndpoints.GoalJars(await db.GoalJars.AsNoTracking().Where(x => x.ChildId == child.Id).ToListAsync(ct)),
                lessonsDone = await db.Lessons.Where(x => x.ChildId == child.Id).Select(x => x.LessonId).ToListAsync(ct),
                owned = owned.Items,
                ownedComplete = owned.Complete,
                // A repeating chore whose day hasn't come is listed too, marked so it can't be done yet.
                pendingTasks = tasks.OrderBy(t => t.DueDate).Select(t => new { id = t.Id, title = t.Title, reward = t.Reward.Amount, state = t.State.ToString(), hasPhoto = withPhoto.Contains(t.Id), sentBack = t.SentBackAtUtc != null, dueDate = t.DueDate, repeats = t.Recurrence != TaskRecurrence.OneTime, recurrence = t.Recurrence.ToString(), upcoming = t.IsUpcoming(ChoreTask.Today()) }),
                giftedShares = owned.Gifts.Select(g => new { g.Symbol, g.Amount, g.Currency, g.RedeemedAtUtc })
            });
        }).RequireAuthorization("ChildReadOnly");
    }

    private sealed record ChildAccountState(bool HasApplication);
    private sealed record ChildAccountResponse(Guid UserId, string LoginCode);
    private sealed record LinkedUserResponse(Guid UserId);

    public sealed record CreateChildRequest(string DisplayName, DateOnly DateOfBirth, string Pin, string? Currency, Guid FamilyId = default,
        string? FirstName = null, string? FamilyName = null, string? Nickname = null);
    public sealed record AddPartnerRequest(string Email);
    public sealed record ResetPinRequest(string? Pin);
    public sealed record CreateTaskRequest(Guid ChildId, string Title, string? Description,
        decimal RewardAmount, string? Currency, DateOnly DueDate, TaskRecurrence Recurrence, bool RequiresPhotoProof);
}
