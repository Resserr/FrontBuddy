using FrontBuddy.Application.Abstractions.Authentication;
using FrontBuddy.Domain.Users;

namespace FrontBuddy.Application.Tests.TestSupport;

internal sealed class FakeCurrentUser : ICurrentUser
{
    public Guid UserId { get; set; }

    public PlatformRole PlatformRole { get; set; }
}
