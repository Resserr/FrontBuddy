using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.Users;

/// <summary>
/// Who the identity provider says the user is: the token's issuer and subject.
/// </summary>
public sealed record ExternalIdentity
{
    public const int IssuerMaximumLength = 200;
    public const int UserIdMaximumLength = 250;

    private ExternalIdentity(string issuer, string userId)
    {
        Issuer = issuer;
        UserId = userId;
    }

    public string Issuer { get; }

    public string UserId { get; }

    public static Result<ExternalIdentity> Create(string? issuer, string? userId)
    {
        if (string.IsNullOrWhiteSpace(issuer) || issuer.Length > IssuerMaximumLength ||
            string.IsNullOrWhiteSpace(userId) || userId.Length > UserIdMaximumLength)
        {
            return UserErrors.InvalidExternalIdentity;
        }

        return new ExternalIdentity(issuer, userId);
    }
}
