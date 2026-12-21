using FrontBuddy.Application.Abstractions.Authentication;
using FrontBuddy.Application.Abstractions.Messaging;

namespace FrontBuddy.Application.Users.SignIn;

public sealed record SignInCommand(ExternalIdentityClaims Identity) : ICommand<SignedInUserResponse>;
