using FrontBuddy.Application.Abstractions.Messaging;

namespace FrontBuddy.Application.Users.GetCurrentUser;

public sealed record GetCurrentUserQuery : IQuery<CurrentUserResponse>;
