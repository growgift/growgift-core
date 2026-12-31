using GrowGift.Family.Domain;
using GrowGift.Infrastructure.Common.Outbox;
using Microsoft.EntityFrameworkCore;

namespace GrowGift.Family.Infrastructure.Persistence;

public sealed class FamilyDbContext(DbContextOptions<FamilyDbContext> options) : DbContext(options)
{
    public DbSet<Child> Children => Set<Child>();
    public DbSet<Partner> Partners => Set<Partner>();
    public DbSet<ChildWallet> Wallets => Set<ChildWallet>();
    public DbSet<ChoreTask> Tasks => Set<ChoreTask>();
    public DbSet<ChorePhoto> Photos => Set<ChorePhoto>();
    public DbSet<ProfilePhoto> ProfilePhotos => Set<ProfilePhoto>();
    public DbSet<JarChoice> JarChoices => Set<JarChoice>();
    public DbSet<JarInvestment> JarInvestments => Set<JarInvestment>();
    public DbSet<JarGoal> JarGoals => Set<JarGoal>();
    public DbSet<JarGoalPhoto> JarGoalPhotos => Set<JarGoalPhoto>();
    public DbSet<GoalJar> GoalJars => Set<GoalJar>();
    public DbSet<GoalJarPhoto> GoalJarPhotos => Set<GoalJarPhoto>();
    public DbSet<LessonProgress> Lessons => Set<LessonProgress>();
    public DbSet<OutboxMessage> Outbox => Set<OutboxMessage>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.HasDefaultSchema("family");

        b.Entity<Child>(e =>
        {
            e.ToTable("children");
            e.Property(x => x.FirstName).HasMaxLength(60);
            e.Property(x => x.FamilyName).HasMaxLength(60);
            e.Property(x => x.Nickname).HasMaxLength(60);
            e.HasKey(x => x.Id);
            e.Property(x => x.DisplayName).HasMaxLength(80);
            e.Property(x => x.LoginCode).HasMaxLength(10);
            e.HasIndex(x => x.FamilyId);
            e.HasIndex(x => x.ParentUserId);
            e.Ignore(x => x.DomainEvents);
        });

        b.Entity<Partner>(e =>
        {
            e.ToTable("partners");
            e.HasKey(x => x.Id);
            e.Property(x => x.Email).HasMaxLength(254);
            e.HasIndex(x => x.FamilyId);
            e.HasIndex(x => x.UserId).IsUnique(); // one family per partner account
            e.Ignore(x => x.DomainEvents);
        });

        b.Entity<ChildWallet>(e =>
        {
            e.ToTable("child_wallets");
            e.HasKey(x => x.Id);
            e.Property(x => x.Currency).HasMaxLength(3);
            e.HasIndex(x => x.ChildId).IsUnique();
            e.HasMany<JarEntry>("_ledger").WithOne().HasForeignKey(j => j.WalletId);
            e.Navigation("_ledger").UsePropertyAccessMode(PropertyAccessMode.Field);
            e.Ignore(x => x.DomainEvents);
            e.Ignore(x => x.Ledger);
        });

        b.Entity<JarEntry>(e =>
        {
            e.ToTable("jar_entries");
            e.HasKey(x => x.Id);
            // The id is set in code. Without this EF takes a new entry on a loaded wallet for an existing row,
            // issues an UPDATE, and approving a chore fails.
            e.Property(x => x.Id).ValueGeneratedNever();
            e.Property(x => x.Jar).HasConversion<string>().HasMaxLength(16);
            e.OwnsOne(x => x.Amount, m =>
            {
                m.Property(p => p.Amount).HasColumnName("amount").HasPrecision(18, 4);
                m.Property(p => p.Currency).HasColumnName("currency").HasMaxLength(3);
            });
            e.Property(x => x.Reference).HasMaxLength(120);
            e.HasIndex(x => new { x.WalletId, x.Jar });
        });

        b.Entity<ProfilePhoto>(e =>
        {
            e.ToTable("profile_photos");
            e.HasKey(x => x.PersonId);
            e.Property(x => x.PersonId).ValueGeneratedNever();
            e.HasIndex(x => x.FamilyId);
        });

        b.Entity<JarChoice>(e =>
        {
            e.ToTable("jar_choices");
            e.HasKey(x => new { x.ChildId, x.Jar });
            e.Property(x => x.Jar).HasConversion<string>().HasMaxLength(16);
            e.Property(x => x.Symbol).HasMaxLength(12);
            e.HasOne<Child>().WithMany().HasForeignKey(x => x.ChildId).OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<JarInvestment>(e =>
        {
            e.ToTable("jar_investments");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).ValueGeneratedNever();
            e.Property(x => x.Jar).HasConversion<string>().HasMaxLength(16);
            e.Property(x => x.Symbol).HasMaxLength(12);
            e.Property(x => x.State).HasMaxLength(16);
            e.Property(x => x.OrderRef).HasMaxLength(100);
            e.Property(x => x.AmountAud).HasPrecision(18, 4);
            e.HasIndex(x => x.BatchId);
            e.HasIndex(x => x.ChildId);
        });

        b.Entity<JarGoal>(e =>
        {
            e.ToTable("jar_goals");
            e.HasKey(x => new { x.ChildId, x.Jar });
            e.Property(x => x.Jar).HasConversion<string>().HasMaxLength(16);
            e.Property(x => x.Name).HasMaxLength(60);
            e.Property(x => x.TargetAud).HasPrecision(18, 2);
            e.Property(x => x.WeeklyAud).HasPrecision(18, 2);
            e.HasOne<Child>().WithMany().HasForeignKey(x => x.ChildId).OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<JarGoalPhoto>(e =>
        {
            e.ToTable("jar_goal_photos");
            e.HasKey(x => new { x.ChildId, x.Jar });
            e.Property(x => x.Jar).HasConversion<string>().HasMaxLength(16);
            e.HasOne<Child>().WithMany().HasForeignKey(x => x.ChildId).OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<GoalJar>(e =>
        {
            e.ToTable("goal_jars");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).ValueGeneratedNever();
            e.Property(x => x.Jar).HasConversion<string>().HasMaxLength(16);
            e.Property(x => x.Symbol).HasMaxLength(12);
            e.Property(x => x.Name).HasMaxLength(60);
            e.Property(x => x.TargetAud).HasPrecision(18, 2);
            e.Property(x => x.WeeklyAud).HasPrecision(18, 2);
            e.Property(x => x.BalanceAud).HasPrecision(18, 2);
            e.HasIndex(x => x.ChildId);
        });

        b.Entity<GoalJarPhoto>(e =>
        {
            e.ToTable("goal_jar_photos");
            e.HasKey(x => x.GoalId);
            e.Property(x => x.GoalId).ValueGeneratedNever();
            e.HasOne<GoalJar>().WithMany().HasForeignKey(x => x.GoalId).OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<LessonProgress>(e =>
        {
            e.ToTable("lesson_progress");
            e.HasKey(x => new { x.ChildId, x.LessonId });
            e.Property(x => x.LessonId).HasMaxLength(40);
            e.HasOne<Child>().WithMany().HasForeignKey(x => x.ChildId).OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<ChoreTask>(e =>
        {
            e.ToTable("chore_tasks");
            e.HasKey(x => x.Id);
            e.Property(x => x.Title).HasMaxLength(120);
            e.Property(x => x.Description).HasMaxLength(2000);
            e.Property(x => x.State).HasConversion<string>().HasMaxLength(16).IsConcurrencyToken();
            e.Property(x => x.Recurrence).HasConversion<string>().HasMaxLength(16);
            e.OwnsOne(x => x.Reward, m =>
            {
                m.Property(p => p.Amount).HasColumnName("reward_amount").HasPrecision(18, 4);
                m.Property(p => p.Currency).HasColumnName("reward_currency").HasMaxLength(3);
            });
            e.HasIndex(x => new { x.ChildId, x.State });
            e.Ignore(x => x.DomainEvents);
        });

        b.Entity<ChorePhoto>(e =>
        {
            e.ToTable("chore_photos");
            e.HasKey(x => x.TaskId);
            e.Property(x => x.TaskId).ValueGeneratedNever();
            // Removing a chore removes its photo.
            e.HasOne<ChoreTask>().WithOne().HasForeignKey<ChorePhoto>(x => x.TaskId).OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<OutboxMessage>(e =>
        {
            e.ToTable("outbox_messages");
            e.HasKey(x => x.Id);
        });
    }
}
