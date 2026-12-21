using FrontBuddy.Domain.Users;

namespace FrontBuddy.Application.Abstractions.Authentication;

public interface ICurrentUser
{
    Guid UserId { get; }

    PlatformRole PlatformRole { get; }
}
