using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.Users;

public sealed class User : Entity
{
    private User(
        Guid id,
        ExternalIdentity externalIdentity,
        EmailAddress email,
        UserStatus status,
        DisplayName displayName,
        DateTime createdOnUTc
    ) : base(id)
    {
        ExternalIdentity = externalIdentity;
        Email = email;
        Status = status;
        DisplayName = displayName;
        CreatedOnUtc = createdOnUTc;
    }

    public ExternalIdentity ExternalIdentity { get; private set; }

    public EmailAddress Email { get; private set; }

    public UserStatus Status { get; private set; }

    public DisplayName DisplayName { get; private set; }

    public DateTime CreatedOnUtc { get; private set; }

    public DateTime? UpdatedOnUtc { get; private set; }

    public static User Create(
        ExternalIdentity externalIdentity, 
        EmailAddress email,
        DisplayName displayName, 
        DateTime createdOnUtc)
    {
        return new User(
            Guid.NewGuid(),
            externalIdentity,
            email,
            UserStatus.Created,
            displayName,
            createdOnUtc
        );
    }

    public Result Suspend(DateTime updatedAtUtc)
    {
        Status = UserStatus.Suspended;
        UpdatedOnUtc = updatedAtUtc;

        return Result.Success();
    }

    public Result Activate(DateTime updatedAtUtc)
    {
        Status = UserStatus.Active;
        UpdatedOnUtc = updatedAtUtc;

        return Result.Success();
    }

    public Result Reactivate(DateTime updatedAtUtc)
    {
        Status = UserStatus.Active;
        UpdatedOnUtc = updatedAtUtc;

        return Result.Success();
    }
}