namespace GrowGift.Family.Domain;

/// <summary>A child's photo of a finished chore. One per chore; a new one replaces it.</summary>
public sealed class ChorePhoto
{
    public const int MaxBytes = 3 * 1024 * 1024;

    private ChorePhoto() { }

    public Guid TaskId { get; private set; }
    public byte[] Data { get; private set; } = default!;
    public DateTimeOffset UploadedAtUtc { get; private set; }

    public static ChorePhoto For(Guid taskId, byte[] jpeg) =>
        new() { TaskId = taskId, Data = jpeg, UploadedAtUtc = DateTimeOffset.UtcNow };

    public void Replace(byte[] jpeg)
    {
        Data = jpeg;
        UploadedAtUtc = DateTimeOffset.UtcNow;
    }

    /// <summary>
    /// The image with its metadata removed (location, camera, comments), or null when it isn't a JPEG.
    /// The website already re-draws photos before sending them; this makes sure whatever sends them.
    /// </summary>
    public static byte[]? CleanJpeg(byte[] input)
    {
        if (input.Length < 4 || input.Length > MaxBytes || input[0] != 0xFF || input[1] != 0xD8) return null;
        using var output = new MemoryStream(input.Length);
        output.Write(input, 0, 2);
        var at = 2;
        while (at + 4 <= input.Length)
        {
            if (input[at] != 0xFF) return null;
            var marker = input[at + 1];
            if (marker == 0xDA)
            {
                // Start of the picture data: keep it up to the end-of-image marker, dropping anything appended after.
                var end = input.AsSpan(at).IndexOf(new byte[] { 0xFF, 0xD9 });
                if (end < 0) return null;
                output.Write(input, at, end + 2);
                return output.ToArray();
            }
            var length = (input[at + 2] << 8) | input[at + 3];
            if (length < 2 || at + 2 + length > input.Length) return null;
            // APP1..APP15 (Exif, XMP and the like) and comments are left out.
            var metadata = marker is >= 0xE1 and <= 0xEF || marker == 0xFE;
            if (!metadata) output.Write(input, at, length + 2);
            at += length + 2;
        }
        return null;
    }
}
