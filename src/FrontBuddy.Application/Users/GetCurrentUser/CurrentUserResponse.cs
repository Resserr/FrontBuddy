namespace FrontBuddy.Application.Users.GetCurrentUser;

public sealed record CurrentUserResponse(
    Guid Id,
    string Email,
    string DisplayName,
    string PlatformRole,
    IReadOnlyList<MembershipResponse> Memberships);
