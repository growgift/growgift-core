namespace GrowGift.Identity.Domain;

/// <summary>This person has been shown the website tour, so it isn't opened for them again.</summary>
public sealed class TourView
{
    private TourView() { }

    public Guid UserId { get; private set; }
    public DateTimeOffset SeenAtUtc { get; private set; }

    public static TourView For(Guid userId) => new() { UserId = userId, SeenAtUtc = DateTimeOffset.UtcNow };
}
