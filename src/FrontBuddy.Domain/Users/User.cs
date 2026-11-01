using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.Users;

public sealed class User : Entity
{
    private User(
        Guid id,
        ExternalIdentity externalIdentity,
        EmailAddress email,
        DisplayName displayName,
        DateTime createdOnUtc)
        : base(id)
    {
        ExternalIdentity = externalIdentity;
        Email = email;
        DisplayName = displayName;
        Status = UserStatus.Created;
        PlatformRole = PlatformRole.None;
        CreatedOnUtc = createdOnUtc;
    }

    private User()
        : base(Guid.Empty)
    {
        ExternalIdentity = null!;
        Email = null!;
        DisplayName = null!;
    }

    public ExternalIdentity ExternalIdentity { get; private set; }

    public EmailAddress Email { get; private set; }

    public UserStatus Status { get; private set; }

    public PlatformRole PlatformRole { get; private set; }

    public DisplayName DisplayName { get; private set; }

    public DateTime CreatedOnUtc { get; private set; }

    public DateTime? UpdatedOnUtc { get; private set; }

    public static User Create(
        ExternalIdentity externalIdentity,
        EmailAddress email,
        DisplayName displayName,
        DateTime createdOnUtc)
    {
        return Create(Guid.NewGuid(), externalIdentity, email, displayName, createdOnUtc);
    }

    public static User Create(
        Guid id,
        ExternalIdentity externalIdentity,
        EmailAddress email,
        DisplayName displayName,
        DateTime createdOnUtc)
    {
        return new User(id, externalIdentity, email, displayName, createdOnUtc);
    }

    /// <summary>
    /// Applies a successful sign-in: rejects suspended or deleted users, activates a user who
    /// has never signed in, and takes the identity provider's current display name.
    /// The email is never changed here.
    /// </summary>
    public Result RecordSignIn(DisplayName displayName, DateTime utcNow)
    {
        if (Status is UserStatus.Suspended or UserStatus.Deleted)
        {
            return UserErrors.NotActive;
        }

        if (Status == UserStatus.Created)
        {
            Status = UserStatus.Active;
            UpdatedOnUtc = utcNow;
        }

        if (DisplayName != displayName)
        {
            DisplayName = displayName;
            UpdatedOnUtc = utcNow;
        }

        return Result.Success();
    }

    public void GrantPlatformAdmin(DateTime utcNow)
    {
        PlatformRole = PlatformRole.Admin;
        UpdatedOnUtc = utcNow;
    }

    public Result Suspend(DateTime utcNow) => ChangeStatus(UserStatus.Suspended, utcNow);

    /// <summary>
    /// Activates a user who was created ahead of time or suspended.
    /// </summary>
    public Result Activate(DateTime utcNow) => ChangeStatus(UserStatus.Active, utcNow);

    public Result Delete(DateTime utcNow) => ChangeStatus(UserStatus.Deleted, utcNow);

    // Deleted is final: nothing brings a deleted user back.
    private Result ChangeStatus(UserStatus status, DateTime utcNow)
    {
        if (Status == UserStatus.Deleted)
        {
            return UserErrors.Deleted;
        }

        Status = status;
        UpdatedOnUtc = utcNow;

        return Result.Success();
    }
}
