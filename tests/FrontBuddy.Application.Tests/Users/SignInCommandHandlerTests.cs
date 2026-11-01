using FrontBuddy.Application.Abstractions.Authentication;
using FrontBuddy.Application.Tests.TestSupport;
using FrontBuddy.Application.Users.SignIn;
using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.Users;
using Microsoft.Extensions.Logging;

namespace FrontBuddy.Application.Tests.Users;

public sealed class SignInCommandHandlerTests
{
    private const string Issuer = "https://issuer.test";

    private readonly TestApplication _app = new();

    private Task<Result<SignedInUserResponse>> SignInAsync(string subject, string email, string displayName) =>
        _app.CreateSender().Send(
            new SignInCommand(new ExternalIdentityClaims(Issuer, subject, email, displayName)),
            TestContext.Current.CancellationToken);

    [Fact]
    public async Task First_sign_in_creates_an_active_user_without_platform_access()
    {
        var result = await SignInAsync("new-subject", "New@Clinic.ua", "New Person");

        Assert.True(result.IsSuccess);
        var user = Assert.Single(_app.Users.Users);
        Assert.Equal(result.Value.UserId, user.Id);
        Assert.Equal(PlatformRole.None, result.Value.PlatformRole);
        Assert.Equal(UserStatus.Active, user.Status);
        Assert.Equal(PlatformRole.None, user.PlatformRole);
        Assert.Equal(ExternalIdentity.Create(Issuer, "new-subject").Value, user.ExternalIdentity);
        Assert.Equal("new@clinic.ua", user.Email.Value);
        Assert.Equal("New Person", user.DisplayName.Value);
        Assert.Equal(1, _app.Users.SaveCount);
    }

    [Fact]
    public async Task Over_long_display_name_is_rejected_without_writing()
    {
        var result = await SignInAsync("new-subject", "new@clinic.ua", new string('a', DisplayName.MaximumLength + 1));

        Assert.Equal(UserErrors.InvalidDisplayName, result.Error);
        Assert.Empty(_app.Users.Users);
        Assert.Equal(0, _app.Users.SaveCount);
    }

    [Fact]
    public async Task Over_long_subject_is_rejected_without_writing()
    {
        var result = await SignInAsync(new string('s', ExternalIdentity.UserIdMaximumLength + 1), "new@clinic.ua", "New Person");

        Assert.Equal(UserErrors.InvalidExternalIdentity, result.Error);
        Assert.Empty(_app.Users.Users);
        Assert.Equal(0, _app.Users.SaveCount);
    }

    [Fact]
    public async Task Signing_in_again_reuses_the_user()
    {
        var first = await SignInAsync("subject-1", "anna@clinic.ua", "Anna");

        var second = await SignInAsync("subject-1", "anna@clinic.ua", "Anna");

        Assert.Equal(first.Value.UserId, second.Value.UserId);
        Assert.Single(_app.Users.Users);
    }

    [Fact]
    public async Task Existing_user_gets_the_new_display_name()
    {
        var user = _app.AddUser(subject: "subject-1", displayName: "Anna");

        var result = await SignInAsync("subject-1", "anna@clinic.ua", "Anna K.");

        Assert.True(result.IsSuccess);
        Assert.Equal("Anna K.", user.DisplayName.Value);
        Assert.Equal(TestApplication.Now, user.UpdatedOnUtc);
    }

    [Fact]
    public async Task Existing_user_keeps_the_stored_email_and_a_warning_is_logged_without_emails()
    {
        var user = _app.AddUser(subject: "subject-1", email: "anna@clinic.ua");

        var result = await SignInAsync("subject-1", "anna.new@clinic.ua", "Anna");

        Assert.True(result.IsSuccess);
        Assert.Equal("anna@clinic.ua", user.Email.Value);
        var warning = Assert.Single(_app.Logs.AppEntries, entry => entry.Level == LogLevel.Warning);
        Assert.Contains(warning.State, pair => pair.Key == "UserId" && Equals(pair.Value, user.Id));
        Assert.All(_app.Logs.AppEntries, entry =>
        {
            Assert.DoesNotContain("anna@clinic.ua", entry.Message);
            Assert.DoesNotContain("anna.new@clinic.ua", entry.Message);
        });
    }

    [Fact]
    public async Task Email_casing_difference_is_not_a_mismatch()
    {
        _app.AddUser(subject: "subject-1", email: "anna@clinic.ua");

        await SignInAsync("subject-1", "Anna@Clinic.UA", "Anna");

        Assert.DoesNotContain(_app.Logs.AppEntries, entry => entry.Level == LogLevel.Warning);
    }

    [Fact]
    public async Task Created_user_is_activated_on_sign_in()
    {
        var user = _app.AddUser(subject: "subject-1", status: UserStatus.Created);

        var result = await SignInAsync("subject-1", "anna@clinic.ua", "Anna");

        Assert.True(result.IsSuccess);
        Assert.Equal(UserStatus.Active, user.Status);
    }

    [Theory]
    [InlineData(UserStatus.Suspended)]
    [InlineData(UserStatus.Deleted)]
    public async Task Inactive_user_is_rejected_and_nothing_is_saved(UserStatus status)
    {
        _app.AddUser(subject: "subject-1", status: status);

        var result = await SignInAsync("subject-1", "anna@clinic.ua", "Anna");

        Assert.Equal(UserErrors.NotActive, result.Error);
        Assert.Equal(0, _app.Users.SaveCount);
    }

    [Fact]
    public async Task First_sign_in_with_an_email_owned_by_another_user_is_rejected()
    {
        _app.AddUser(subject: "someone-else", email: "anna@clinic.ua");

        var result = await SignInAsync("subject-1", "Anna@clinic.ua", "Anna");

        Assert.Equal(UserErrors.EmailInUse, result.Error);
        Assert.Single(_app.Users.Users);
        Assert.Equal(0, _app.Users.SaveCount);
    }

    [Fact]
    public async Task Invalid_email_is_rejected()
    {
        var result = await SignInAsync("subject-1", "not-an-email", "Anna");

        Assert.Equal(UserErrors.InvalidEmail, result.Error);
    }

    [Fact]
    public async Task Concurrent_first_sign_in_uses_the_user_created_by_the_other_request()
    {
        User? winner = null;
        _app.Users.FailNextSaveWithUniqueViolation(store =>
        {
            winner = User.Create(
                ExternalIdentity.Create(Issuer, "subject-1").Value,
                EmailAddress.Create("anna@clinic.ua").Value,
                DisplayName.Create("Anna").Value,
                TestApplication.Now);
            store.Users.Add(winner);
        });

        var result = await SignInAsync("subject-1", "anna@clinic.ua", "Anna");

        Assert.True(result.IsSuccess);
        Assert.NotNull(winner);
        Assert.Equal(winner.Id, result.Value.UserId);
        Assert.Single(_app.Users.Users);
    }

    [Fact]
    public async Task Same_identity_created_by_another_request_before_the_email_check_signs_in()
    {
        User? winner = null;
        _app.Users.BeforeNextEmailCheck(store =>
        {
            winner = User.Create(
                ExternalIdentity.Create(Issuer, "subject-1").Value,
                EmailAddress.Create("anna@clinic.ua").Value,
                DisplayName.Create("Anna").Value,
                TestApplication.Now);
            winner.Activate(TestApplication.Now);
            store.Users.Add(winner);
        });

        var result = await SignInAsync("subject-1", "anna@clinic.ua", "Anna");

        Assert.True(result.IsSuccess);
        Assert.NotNull(winner);
        Assert.Equal(winner.Id, result.Value.UserId);
        Assert.Single(_app.Users.Users);
    }

    [Fact]
    public async Task Concurrent_sign_in_still_rejects_a_suspended_winner()
    {
        _app.Users.BeforeNextEmailCheck(store =>
        {
            var winner = User.Create(
                ExternalIdentity.Create(Issuer, "subject-1").Value,
                EmailAddress.Create("anna@clinic.ua").Value,
                DisplayName.Create("Anna").Value,
                TestApplication.Now);
            winner.Suspend(TestApplication.Now);
            store.Users.Add(winner);
        });

        var result = await SignInAsync("subject-1", "anna@clinic.ua", "Anna");

        Assert.Equal(UserErrors.NotActive, result.Error);
    }

    [Fact]
    public async Task Concurrent_insert_of_the_same_email_by_another_identity_is_an_email_conflict()
    {
        _app.Users.FailNextSaveWithUniqueViolation(store => store.Users.Add(User.Create(
            ExternalIdentity.Create(Issuer, "someone-else").Value,
            EmailAddress.Create("anna@clinic.ua").Value,
            DisplayName.Create("Other").Value,
            TestApplication.Now)));

        var result = await SignInAsync("subject-1", "anna@clinic.ua", "Anna");

        Assert.Equal(UserErrors.EmailInUse, result.Error);
    }
}
