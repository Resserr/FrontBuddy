using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.Users;

public static class UserErrors
{
    public static readonly Error NotFound = new(
        "User.NotFound",
        "The user was not found.",
        ErrorType.NotFound);

    public static readonly Error NotActive = new(
        "User.NotActive",
        "The user account is not active.",
        ErrorType.Forbidden);

    public static readonly Error EmailInUse = new(
        "User.EmailInUse",
        "This sign-in can't be linked to an account.",
        ErrorType.Conflict);

    public static readonly Error InvalidEmail = new(
        "User.InvalidEmail",
        "The email address is invalid.",
        ErrorType.Validation);

    public static readonly Error InvalidDisplayName = new(
        "User.InvalidDisplayName",
        "The display name is empty or too long.",
        ErrorType.Validation);

    public static readonly Error InvalidExternalIdentity = new(
        "User.InvalidExternalIdentity",
        "The identity provider's issuer or subject is empty or too long.",
        ErrorType.Validation);

    public static readonly Error Deleted = new(
        "User.Deleted",
        "A deleted user's status can't be changed.",
        ErrorType.Conflict);
}
