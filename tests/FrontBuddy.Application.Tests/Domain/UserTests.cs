using FrontBuddy.Domain.Users;

namespace FrontBuddy.Application.Tests.Domain;

public sealed class UserTests
{
    private static readonly DateTime Now = new(2026, 10, 25, 12, 0, 0, DateTimeKind.Utc);

    private static User NewUser(string displayName = "Anna") => User.Create(
        new ExternalIdentity("https://issuer.test", "subject-1"),
        EmailAddress.Create("anna@clinic.ua").Value,
        new DisplayName(displayName),
        Now.AddDays(-1));

    [Fact]
    public void Create_starts_as_created_without_platform_access()
    {
        var user = NewUser();

        Assert.Equal(UserStatus.Created, user.Status);
        Assert.Equal(PlatformRole.None, user.PlatformRole);
        Assert.Null(user.UpdatedOnUtc);
    }

    [Fact]
    public void GrantPlatformAdmin_sets_admin()
    {
        var user = NewUser();

        user.GrantPlatformAdmin(Now);

        Assert.Equal(PlatformRole.Admin, user.PlatformRole);
        Assert.Equal(Now, user.UpdatedOnUtc);
    }

    [Fact]
    public void RecordSignIn_activates_a_created_user()
    {
        var user = NewUser();

        var result = user.RecordSignIn(new DisplayName("Anna"), Now);

        Assert.True(result.IsSuccess);
        Assert.Equal(UserStatus.Active, user.Status);
        Assert.Equal(Now, user.UpdatedOnUtc);
    }

    [Fact]
    public void RecordSignIn_with_the_same_name_changes_nothing_for_an_active_user()
    {
        var user = NewUser();
        user.Activate(Now.AddHours(-1));

        user.RecordSignIn(new DisplayName("Anna"), Now);

        Assert.Equal(Now.AddHours(-1), user.UpdatedOnUtc);
    }

    [Fact]
    public void RecordSignIn_takes_a_new_display_name()
    {
        var user = NewUser();
        user.Activate(Now.AddHours(-1));

        user.RecordSignIn(new DisplayName("Anna K."), Now);

        Assert.Equal("Anna K.", user.DisplayName.Value);
        Assert.Equal(Now, user.UpdatedOnUtc);
    }

    [Theory]
    [InlineData(UserStatus.Suspended)]
    [InlineData(UserStatus.Deleted)]
    public void RecordSignIn_rejects_inactive_users_and_changes_nothing(UserStatus status)
    {
        var user = NewUser();
        if (status == UserStatus.Suspended)
        {
            user.Suspend(Now.AddHours(-1));
        }
        else
        {
            user.Delete(Now.AddHours(-1));
        }

        var result = user.RecordSignIn(new DisplayName("Someone else"), Now);

        Assert.Equal(UserErrors.NotActive, result.Error);
        Assert.Equal(status, user.Status);
        Assert.Equal("Anna", user.DisplayName.Value);
        Assert.Equal(Now.AddHours(-1), user.UpdatedOnUtc);
    }
}
