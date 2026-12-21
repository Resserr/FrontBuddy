namespace FrontBuddy.Application.Users.GetCurrentUser;

public sealed record MembershipResponse(Guid TenantId, string TenantName, string Role);
