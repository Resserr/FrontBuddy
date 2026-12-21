using FrontBuddy.Domain.Users;

namespace FrontBuddy.Application.Users.SignIn;

public sealed record SignedInUserResponse(Guid UserId, PlatformRole PlatformRole);
