using FrontBuddy.Application.Abstractions.Authentication;
using FrontBuddy.Domain.Users;

namespace FrontBuddy.Api.Authentication;

internal sealed class CurrentUser : ICurrentUser
{
    private SignedIn? _signedIn;

    public Guid UserId => Value.UserId;

    public PlatformRole PlatformRole => Value.PlatformRole;

    private SignedIn Value => _signedIn ?? throw new InvalidOperationException("The current user has not been resolved for this request.");

    public void Set(Guid userId, PlatformRole platformRole) => _signedIn = new SignedIn(userId, platformRole);

    private sealed record SignedIn(Guid UserId, PlatformRole PlatformRole);
}
