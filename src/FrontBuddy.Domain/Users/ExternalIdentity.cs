namespace FrontBuddy.Domain.Users;
public record class ExternalIdentity(string Issuer, string UserId);