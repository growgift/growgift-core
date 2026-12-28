using System.Text.Json;
using System.Text.RegularExpressions;

namespace GrowGift.Notifications;

/// <summary>
/// Stand-in for the email provider while no provider account is active (Email:Mode = Log).
/// It plugs into the SendGrid client as its HTTP handler, so every handler in this service keeps working
/// unchanged: nothing leaves the machine and the send "succeeds" with 202. Only the recipient and subject are
/// logged, never the body (it can hold redemption codes). The one exception is the account-verification
/// link, which is logged so a developer can verify an account without an inbox, and, in Development only,
/// the password reset link.
/// </summary>
public sealed partial class LogOnlyEmailHandler(ILogger logger, bool logResetLinks = false) : HttpMessageHandler
{
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        string to = "?", subject = "?";
        string? verifyLink = null;
        string? resetLink = null;
        try
        {
            var json = request.Content is null ? "{}" : await request.Content.ReadAsStringAsync(ct);
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;
            if (root.TryGetProperty("personalizations", out var p) && p.GetArrayLength() > 0
                && p[0].TryGetProperty("to", out var tos) && tos.GetArrayLength() > 0)
                to = tos[0].GetProperty("email").GetString() ?? "?";
            if (root.TryGetProperty("subject", out var s)) subject = s.GetString() ?? "?";
            if (root.TryGetProperty("content", out var contents))
                foreach (var c in contents.EnumerateArray())
                {
                    var value = c.GetProperty("value").GetString() ?? "";
                    var m = VerifyLink().Match(value);
                    if (m.Success) { verifyLink = m.Value; break; }
                    var r = ResetLink().Match(value);
                    if (r.Success) { resetLink = r.Value; break; }
                }
        }
        catch (Exception ex) when (ex is JsonException or KeyNotFoundException or InvalidOperationException)
        {
            // Logging only; never fail a send because the log line could not be built.
        }

        logger.LogWarning("EMAIL NOT SENT (Email:Mode=Log): to={To} subject={Subject}", to, subject);
        if (verifyLink is not null)
            logger.LogWarning("DEV ONLY: account verification link for {To}: {Link}", to, verifyLink);
        if (resetLink is not null && logResetLinks)
            logger.LogWarning("DEV ONLY: password reset link for {To}: {Link}", to, resetLink);
        return new HttpResponseMessage(System.Net.HttpStatusCode.Accepted) { Content = new StringContent("") };
    }

    [GeneratedRegex(@"https?://[^\s""'<>]+/verify-email\?token=[^\s""'<>]+")]
    private static partial Regex VerifyLink();

    [GeneratedRegex(@"https?://[^\s""'<>]+/reset-password\?token=[^\s""'<>]+")]
    private static partial Regex ResetLink();
}
