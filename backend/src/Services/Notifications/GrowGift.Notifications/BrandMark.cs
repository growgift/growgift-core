using SendGrid.Helpers.Mail;

namespace GrowGift.Notifications;

/// <summary>
/// The logo mark shown at the top of every email. It travels inside the message (referred to as cid:gg-mark), so
/// it shows without the website having to be publicly reachable.
/// </summary>
public static class BrandMark
{
    private const string ContentId = "gg-mark";
    private static readonly string Base64 = Load();

    private static string Load()
    {
        using var stream = typeof(BrandMark).Assembly.GetManifestResourceStream("logo-mark.png")
            ?? throw new InvalidOperationException("The email logo is missing from the build.");
        using var copy = new MemoryStream();
        stream.CopyTo(copy);
        return Convert.ToBase64String(copy.ToArray());
    }

    public static SendGridMessage WithLogo(this SendGridMessage message)
    {
        message.AddAttachment(new Attachment
        {
            Content = Base64, Filename = "growgift.png", Type = "image/png", Disposition = "inline", ContentId = ContentId
        });
        return message;
    }
}
