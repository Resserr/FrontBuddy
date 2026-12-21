using FrontBuddy.Application.Abstractions.Data;
using FrontBuddy.Application.Abstractions.Messaging;
using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.Users;
using Microsoft.Extensions.Logging;

namespace FrontBuddy.Application.Users.SignIn;

internal sealed class SignInCommandHandler(
    IUserRepository userRepository,
    IUnitOfWork unitOfWork,
    TimeProvider timeProvider,
    ILogger<SignInCommandHandler> logger)
    : ICommandHandler<SignInCommand, SignedInUserResponse>
{
    public async Task<Result<SignedInUserResponse>> Handle(SignInCommand request, CancellationToken cancellationToken)
    {
        var emailResult = EmailAddress.Create(request.Identity.Email);
        if (emailResult.IsFailure)
        {
            return emailResult.Error;
        }

        var externalIdentityResult = ExternalIdentity.Create(request.Identity.Issuer, request.Identity.Subject);
        if (externalIdentityResult.IsFailure)
        {
            return externalIdentityResult.Error;
        }

        var displayNameResult = DisplayName.Create(request.Identity.DisplayName);
        if (displayNameResult.IsFailure)
        {
            return displayNameResult.Error;
        }

        var email = emailResult.Value;
        var externalIdentity = externalIdentityResult.Value;
        var displayName = displayNameResult.Value;
        var utcNow = timeProvider.GetUtcNow().UtcDateTime;

        var user = await userRepository.GetByExternalIdentityAsync(externalIdentity, cancellationToken);

        if (user is null)
        {
            return await CreateUserAsync(externalIdentity, email, displayName, utcNow, cancellationToken);
        }

        return await SignInExistingAsync(user, email, displayName, utcNow, cancellationToken);
    }

    private async Task<Result<SignedInUserResponse>> SignInExistingAsync(
        User user,
        EmailAddress email,
        DisplayName displayName,
        DateTime utcNow,
        CancellationToken cancellationToken)
    {
        var signInResult = user.RecordSignIn(displayName, utcNow);
        if (signInResult.IsFailure)
        {
            logger.LogInformation("Sign-in rejected for user {UserId}: account not active", user.Id);
            return signInResult.Error;
        }

        if (user.Email != email)
        {
            logger.LogWarning("Identity provider email differs from the stored email for user {UserId}", user.Id);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);

        return new SignedInUserResponse(user.Id, user.PlatformRole);
    }

    private async Task<Result<SignedInUserResponse>> CreateUserAsync(
        ExternalIdentity externalIdentity,
        EmailAddress email,
        DisplayName displayName,
        DateTime utcNow,
        CancellationToken cancellationToken)
    {
        if (await userRepository.EmailExistsAsync(email, cancellationToken))
        {
            return await SignInCreatedByAnotherRequestAsync(externalIdentity, email, displayName, utcNow, cancellationToken);
        }

        var user = User.Create(externalIdentity, email, displayName, utcNow);
        user.RecordSignIn(displayName, utcNow);
        userRepository.Add(user);

        try
        {
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
        catch (UniqueConstraintException)
        {
            return await SignInCreatedByAnotherRequestAsync(externalIdentity, email, displayName, utcNow, cancellationToken);
        }

        logger.LogInformation("Created user {UserId} on first sign-in", user.Id);

        return new SignedInUserResponse(user.Id, user.PlatformRole);
    }

    /// <summary>
    /// The email (or identity) is already taken. If a concurrent first sign-in for the same identity
    /// created the user, sign in as that user; otherwise the email belongs to someone else.
    /// </summary>
    private async Task<Result<SignedInUserResponse>> SignInCreatedByAnotherRequestAsync(
        ExternalIdentity externalIdentity,
        EmailAddress email,
        DisplayName displayName,
        DateTime utcNow,
        CancellationToken cancellationToken)
    {
        var existing = await userRepository.GetByExternalIdentityAsync(externalIdentity, cancellationToken);
        if (existing is null)
        {
            logger.LogInformation("First sign-in rejected: email already belongs to another user");
            return UserErrors.EmailInUse;
        }

        return await SignInExistingAsync(existing, email, displayName, utcNow, cancellationToken);
    }
}
