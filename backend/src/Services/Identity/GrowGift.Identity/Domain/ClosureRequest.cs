namespace GrowGift.Identity.Domain;

/// <summary>Someone asked to close their account. A request only: support acts on it, nothing is changed here.</summary>
public sealed class ClosureRequest
{
    private ClosureRequest() { }

    public Guid UserId { get; private set; }
    public string? Reason { get; private set; }
    public DateTimeOffset RequestedAtUtc { get; private set; }

    public static ClosureRequest From(Guid userId, string? reason) => new()
    {
        UserId = userId,
        Reason = string.IsNullOrWhiteSpace(reason) ? null : reason.Trim() is var r && r.Length > 1000 ? r[..1000] : reason.Trim(),
        RequestedAtUtc = DateTimeOffset.UtcNow
    };
}
