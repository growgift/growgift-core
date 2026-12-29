namespace GrowGift.Family.Domain;

/// <summary>A family member's picture. The person is a child, a partner, or the account holder (their user id).</summary>
public sealed class ProfilePhoto
{
    private ProfilePhoto() { }

    public Guid PersonId { get; private set; }
    public Guid FamilyId { get; private set; }
    public byte[] Data { get; private set; } = default!;
    public DateTimeOffset UploadedAtUtc { get; private set; }

    public static ProfilePhoto For(Guid personId, Guid familyId, byte[] jpeg) =>
        new() { PersonId = personId, FamilyId = familyId, Data = jpeg, UploadedAtUtc = DateTimeOffset.UtcNow };

    public void Replace(byte[] jpeg)
    {
        Data = jpeg;
        UploadedAtUtc = DateTimeOffset.UtcNow;
    }

    /// <summary>Changes whenever the picture does, so pages know to fetch it again.</summary>
    public static long Version(DateTimeOffset uploadedAtUtc) => uploadedAtUtc.ToUnixTimeMilliseconds();
}
