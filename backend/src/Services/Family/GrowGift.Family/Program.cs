using Microsoft.EntityFrameworkCore.Infrastructure;
using Confluent.Kafka;
using FluentValidation;
using GrowGift.Family.Infrastructure.Persistence;
using GrowGift.Infrastructure.Common.Messaging;
using GrowGift.Infrastructure.Common.Outbox;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<FamilyDbContext>(o =>
    o.UseNpgsql(builder.Configuration.GetConnectionString("family"),
        npgsql => npgsql.EnableRetryOnFailure(3)));

builder.Services.AddSingleton<IProducer<string, string>>(_ =>
    new ProducerBuilder<string, string>(new ProducerConfig
    {
        BootstrapServers = builder.Configuration["Kafka:BootstrapServers"],
        EnableIdempotence = true,
        Acks = Acks.All
    }).Build());
builder.Services.AddScoped<IEventPublisher, OutboxEventPublisher<FamilyDbContext>>();
builder.Services.AddHostedService<OutboxRelayService<FamilyDbContext>>();
builder.Services.AddHostedService<GrowGift.Family.Application.WeeklyContributions>();

builder.Services.AddMediatR(cfg => cfg.RegisterServicesFromAssemblyContaining<Program>());
builder.Services.AddValidatorsFromAssemblyContaining<Program>();
builder.Services.AddHttpClient("identity", c =>
    c.BaseAddress = new Uri(builder.Configuration["Services:IdentityBaseUrl"] ?? "http://localhost:5001"));
builder.Services.AddHttpClient("brokerage", c =>
    c.BaseAddress = new Uri(builder.Configuration["Services:BrokerageBaseUrl"] ?? "http://localhost:5004"));
builder.Services.AddHttpClient("notifications", c =>
{
    c.BaseAddress = new Uri(builder.Configuration["Services:NotificationsBaseUrl"] ?? "http://localhost:5007");
    c.Timeout = TimeSpan.FromSeconds(5); // adding a child shouldn't wait on email
});
builder.Services.AddHttpClient("gifting", c =>
    c.BaseAddress = new Uri(builder.Configuration["Services:GiftingBaseUrl"] ?? "http://localhost:5003"));

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        // Without this, the JWT bearer handler silently remaps well-known
        // short claim types (role, nameid, email, ...) to their legacy
        // long-form XML-namespace URIs on the way in — confirmed via
        // diagnostic logging: the token's "role" claim arrived here as
        // "http://schemas.microsoft.com/ws/2008/06/identity/claims/role",
        // not "role". RequireClaim("role", "parent") below checks the
        // short name specifically, so every "Parent"/"ChildReadOnly" policy
        // check failed with 403 regardless of the actual role value —
        // looking completely correct in a debugger view of the token, and
        // completely broken to RequireClaim. Other services here don't hit
        // this because they only check custom claim names (kyc_status,
        // viewtrade_account, has_shipping_address), which aren't in that
        // legacy mapping table and pass through unchanged either way.
        o.MapInboundClaims = false;
        o.Authority = builder.Configuration["Auth:Authority"];
        o.RequireHttpsMetadata = !builder.Environment.IsDevelopment();
        o.TokenValidationParameters = new TokenValidationParameters
        {
            ValidIssuer = builder.Configuration["Auth:Issuer"],
            ValidAudience = "growgift.api",
            ClockSkew = TimeSpan.FromSeconds(30)
        };
    });

builder.Services.AddAuthorizationBuilder()
    // No kyc_status requirement in the policy itself: a parent can always see and run the family they have. Adding
    // people to it does need the owner's approved application - see NeedsRegistration in FamilyEndpoints.
    .AddPolicy("Parent", p => p.RequireAuthenticatedUser().RequireClaim("role", "parent"))
    // "ChildReadOnly" = looking only, for the child or a parent.
    .AddPolicy("ChildReadOnly", p => p.RequireAuthenticatedUser().RequireClaim("role", "child", "parent"))
    // The only things a child's login may change are their own chores: done / not done, and a photo.
    .AddPolicy("Child", p => p.RequireAuthenticatedUser().RequireClaim("role", "child"));

builder.Services.AddHealthChecks().AddDbContextCheck<FamilyDbContext>();

// The website sends enum values as text (a chore's repeat option is "OneTime"); without this the request is a
// bare 400. Same setting as Gifting.
builder.Services.ConfigureHttpJsonOptions(o =>
    o.SerializerOptions.Converters.Add(new System.Text.Json.Serialization.JsonStringEnumConverter()));

var app = builder.Build();

// Development only: create this service's tables if EF migrations haven't
// been applied. EnsureCreated() can't be used here — it no-ops when the
// database already contains ANY tables, and init.sql pre-creates audit_log.
// Production applies real migrations in the deploy pipeline instead.
if (app.Environment.IsDevelopment())
{
    using var bootstrapScope = app.Services.CreateScope();
    var bootstrapDb = bootstrapScope.ServiceProvider.GetRequiredService<FamilyDbContext>();
    try
    {
        bootstrapDb.Database.GetService<Microsoft.EntityFrameworkCore.Storage.IRelationalDatabaseCreator>().CreateTables();
    }
    catch (Npgsql.PostgresException e) when (e.SqlState == "42P07")
    {
        // Tables already exist — nothing to do.
    }
    // CreateTables adds nothing once any table exists (see infra/sql/family_chore_photos.sql).
    bootstrapDb.Database.ExecuteSqlRaw("""
        CREATE TABLE IF NOT EXISTS family.chore_photos (
            "TaskId" uuid NOT NULL PRIMARY KEY REFERENCES family.chore_tasks ("Id") ON DELETE CASCADE,
            "Data" bytea NOT NULL,
            "UploadedAtUtc" timestamp with time zone NOT NULL
        );
        ALTER TABLE family.chore_tasks ADD COLUMN IF NOT EXISTS "SentBackAtUtc" timestamp with time zone;
        ALTER TABLE family.children ADD COLUMN IF NOT EXISTS "FirstName" character varying(60);
        ALTER TABLE family.children ADD COLUMN IF NOT EXISTS "FamilyName" character varying(60);
        ALTER TABLE family.children ADD COLUMN IF NOT EXISTS "Nickname" character varying(60);
        CREATE TABLE IF NOT EXISTS family.profile_photos (
            "PersonId" uuid NOT NULL PRIMARY KEY,
            "FamilyId" uuid NOT NULL,
            "Data" bytea NOT NULL,
            "UploadedAtUtc" timestamp with time zone NOT NULL
        );
        CREATE INDEX IF NOT EXISTS ix_profile_photos_family ON family.profile_photos ("FamilyId");
        CREATE TABLE IF NOT EXISTS family.jar_choices (
            "ChildId" uuid NOT NULL,
            "Jar" character varying(16) NOT NULL,
            "Symbol" character varying(12) NOT NULL,
            PRIMARY KEY ("ChildId", "Jar")
        );
        CREATE TABLE IF NOT EXISTS family.jar_investments (
            "Id" uuid NOT NULL PRIMARY KEY,
            "BatchId" uuid NOT NULL,
            "ChildId" uuid NOT NULL,
            "Jar" character varying(16) NOT NULL,
            "Symbol" character varying(12) NOT NULL,
            "AmountAud" numeric(18,4) NOT NULL,
            "State" character varying(16) NOT NULL,
            "OrderRef" character varying(100),
            "CreatedAtUtc" timestamp with time zone NOT NULL
        );
        CREATE INDEX IF NOT EXISTS ix_jar_investments_batch ON family.jar_investments ("BatchId");
        CREATE INDEX IF NOT EXISTS ix_jar_investments_child ON family.jar_investments ("ChildId");
        CREATE TABLE IF NOT EXISTS family.jar_goals (
            "ChildId" uuid NOT NULL,
            "Jar" character varying(16) NOT NULL,
            "Name" character varying(60),
            "TargetAud" numeric(18,2),
            "WeeklyAud" numeric(18,2) NOT NULL,
            "NextWeeklyDate" date,
            "PhotoAtUtc" timestamp with time zone,
            PRIMARY KEY ("ChildId", "Jar")
        );
        CREATE TABLE IF NOT EXISTS family.jar_goal_photos (
            "ChildId" uuid NOT NULL,
            "Jar" character varying(16) NOT NULL,
            "Data" bytea NOT NULL,
            PRIMARY KEY ("ChildId", "Jar")
        );
        CREATE TABLE IF NOT EXISTS family.lesson_progress (
            "ChildId" uuid NOT NULL REFERENCES family.children ("Id") ON DELETE CASCADE,
            "LessonId" character varying(40) NOT NULL,
            "CompletedAtUtc" timestamp with time zone NOT NULL,
            PRIMARY KEY ("ChildId", "LessonId")
        );
        DO $$ DECLARE r record; BEGIN
            FOR r IN SELECT conrelid::regclass AS t, conname FROM pg_constraint
                     WHERE contype = 'f' AND confrelid = 'family.children'::regclass
                       AND conrelid IN ('family.jar_choices'::regclass, 'family.jar_goals'::regclass, 'family.jar_goal_photos'::regclass)
            LOOP EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', r.t, r.conname); END LOOP;
        END $$;
        -- The jars used to be named after lock periods. Money already in them carries over.
        UPDATE family.jar_entries SET "Jar" = 'Shares' WHERE "Jar" = 'ShortTerm';
        UPDATE family.jar_entries SET "Jar" = 'Indices' WHERE "Jar" = 'MediumTerm';
        UPDATE family.jar_entries SET "Jar" = 'Etfs' WHERE "Jar" = 'LongTerm';
        """);
    // Goal jars (infra/sql/family_goal_jars.sql). One transaction, so a half-moved goal can't be left behind.
    using (var moving = bootstrapDb.Database.BeginTransaction())
    {
        bootstrapDb.Database.ExecuteSqlRaw("""
        CREATE TABLE IF NOT EXISTS family.goal_jars (
            "Id" uuid NOT NULL PRIMARY KEY,
            "ChildId" uuid NOT NULL,
            "Jar" character varying(16) NOT NULL,
            "Symbol" character varying(12) NOT NULL,
            "Name" character varying(60) NOT NULL,
            "TargetAud" numeric(18,2),
            "WeeklyAud" numeric(18,2) NOT NULL,
            "NextWeeklyDate" date,
            "BalanceAud" numeric(18,2) NOT NULL,
            "PhotoAtUtc" timestamp with time zone,
            "CreatedAtUtc" timestamp with time zone NOT NULL
        );
        CREATE INDEX IF NOT EXISTS ix_goal_jars_child ON family.goal_jars ("ChildId");
        CREATE TABLE IF NOT EXISTS family.goal_jar_photos (
            "GoalId" uuid NOT NULL PRIMARY KEY REFERENCES family.goal_jars ("Id") ON DELETE CASCADE,
            "Data" bytea NOT NULL
        );
        ALTER TABLE family.jar_investments ADD COLUMN IF NOT EXISTS "GoalId" uuid;
        -- Goals that sat on the three jars (those with an amount or a photo) become goal jars of their own, starting empty:
        -- the money stays in the jar. Clearing the old fields afterwards means this runs only once for each.
        CREATE TEMP TABLE moved_goals ON COMMIT DROP AS
            SELECT gen_random_uuid() AS "Id", g."ChildId", g."Jar",
                   COALESCE(c."Symbol", CASE g."Jar" WHEN 'Shares' THEN 'AAPL' WHEN 'Indices' THEN 'VOO' ELSE 'VT' END) AS "Symbol",
                   COALESCE(g."Name", 'My goal') AS "Name", g."TargetAud", g."PhotoAtUtc"
            FROM family.jar_goals g
            JOIN family.children k ON k."Id" = g."ChildId"
            LEFT JOIN family.jar_choices c ON c."ChildId" = g."ChildId" AND c."Jar" = g."Jar"
            WHERE g."TargetAud" IS NOT NULL OR g."PhotoAtUtc" IS NOT NULL;
        INSERT INTO family.goal_jars ("Id", "ChildId", "Jar", "Symbol", "Name", "TargetAud", "WeeklyAud", "BalanceAud", "PhotoAtUtc", "CreatedAtUtc")
            SELECT "Id", "ChildId", "Jar", "Symbol", "Name", "TargetAud", 0, 0, "PhotoAtUtc", now() FROM moved_goals;
        INSERT INTO family.goal_jar_photos ("GoalId", "Data")
            SELECT m."Id", p."Data" FROM moved_goals m JOIN family.jar_goal_photos p ON p."ChildId" = m."ChildId" AND p."Jar" = m."Jar";
        DELETE FROM family.jar_goal_photos p USING moved_goals m WHERE p."ChildId" = m."ChildId" AND p."Jar" = m."Jar";
        UPDATE family.jar_goals g SET "TargetAud" = NULL, "PhotoAtUtc" = NULL FROM moved_goals m WHERE g."ChildId" = m."ChildId" AND g."Jar" = m."Jar";
        """);
        moving.Commit();
    }
}
app.UseAuthentication();
app.UseAuthorization();

// An account whose free period or subscription has ended is read-only (see BillingGate).
app.Use(async (ctx, next) =>
{
    if (GrowGift.SharedKernel.Billing.BillingGate.BlocksRequest(ctx.User, ctx.Request.Method, ctx.Request.Path.Value))
    {
        ctx.Response.StatusCode = StatusCodes.Status402PaymentRequired;
        await ctx.Response.WriteAsJsonAsync(GrowGift.SharedKernel.Billing.BillingGate.BlockedBody);
        return;
    }
    await next();
});
app.MapHealthChecks("/healthz");
GrowGift.Family.Api.FamilyEndpoints.Map(app);
GrowGift.Family.Api.ChoreEndpoints.Map(app);
GrowGift.Family.Api.JarEndpoints.Map(app);
GrowGift.Family.Api.GoalEndpoints.Map(app);
GrowGift.Family.Api.PeopleEndpoints.Map(app);
app.Run();
