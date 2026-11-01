namespace FrontBuddy.Application.Abstractions.Authentication;

public sealed record ExternalIdentityClaims(
    string Issuer,
    string Subject,
    string Email,
    string DisplayName);
