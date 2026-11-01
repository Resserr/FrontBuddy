using System.Diagnostics.CodeAnalysis;
using System.Security.Claims;
using FrontBuddy.Application.Abstractions.Authentication;

namespace FrontBuddy.Api.Authentication;

/// <summary>
/// The only place that knows claim names. Every token (<c>dotnet user-jwts</c> in Development,
/// Entra External ID later) must carry these claims. A missing name falls back to the email's local part.
/// </summary>
internal static class ExternalIdentityClaimsMapper
{
    public const string IssuerClaim = "iss";
    public const string SubjectClaim = "sub";
    public const string EmailClaim = "email";
    public const string NameClaim = "name";

    public static bool TryMap(ClaimsPrincipal principal, [NotNullWhen(true)] out ExternalIdentityClaims? identity)
    {
        var issuer = principal.FindFirstValue(IssuerClaim);
        var subject = principal.FindFirstValue(SubjectClaim);
        var email = principal.FindFirstValue(EmailClaim);
        var name = principal.FindFirstValue(NameClaim);

        if (string.IsNullOrWhiteSpace(issuer) || string.IsNullOrWhiteSpace(subject) || string.IsNullOrWhiteSpace(email))
        {
            identity = null;
            return false;
        }

        var displayName = string.IsNullOrWhiteSpace(name) ? email.Split('@')[0] : name.Trim();

        identity = new ExternalIdentityClaims(issuer, subject, email, displayName);
        return true;
    }
}
