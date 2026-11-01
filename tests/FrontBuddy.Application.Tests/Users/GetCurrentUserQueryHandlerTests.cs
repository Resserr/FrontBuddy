using FrontBuddy.Application.Tests.TestSupport;
using FrontBuddy.Application.Users.GetCurrentUser;
using FrontBuddy.Domain.TenantMemberships;
using FrontBuddy.Domain.Tenants;
using FrontBuddy.Domain.Users;

namespace FrontBuddy.Application.Tests.Users;

public sealed class GetCurrentUserQueryHandlerTests
{
    private readonly TestApplication _app = new();

    private async Task<CurrentUserResponse> SendAsync(User user)
    {
        _app.CurrentUser.UserId = user.Id;
        var result = await _app.CreateSender().Send(new GetCurrentUserQuery(), TestContext.Current.CancellationToken);
        Assert.True(result.IsSuccess);
        return result.Value;
    }

    [Fact]
    public async Task Returns_the_user_and_accessible_memberships_sorted_by_name()
    {
        var user = _app.AddUser(email: "anna@clinic.ua", displayName: "Anna");
        var ternopil = _app.Memberships.Add(user.Id, "Ternopil", TenantStatus.Active, role: MembershipRole.Owner);
        var lviv = _app.Memberships.Add(user.Id, "Lviv", TenantStatus.InProgress, role: MembershipRole.Receptionist);

        var response = await SendAsync(user);

        Assert.Equal(user.Id, response.Id);
        Assert.Equal("anna@clinic.ua", response.Email);
        Assert.Equal("Anna", response.DisplayName);
        Assert.Collection(
            response.Memberships,
            first => Assert.Equal(new MembershipResponse(lviv.TenantId, "Lviv", "Receptionist"), first),
            second => Assert.Equal(new MembershipResponse(ternopil.TenantId, "Ternopil", "Owner"), second));
    }

    [Theory]
    [InlineData(MembershipStatus.Inactive)]
    [InlineData(MembershipStatus.Created)]
    [InlineData(MembershipStatus.Deleted)]
    public async Task Excludes_memberships_that_are_not_active(MembershipStatus status)
    {
        var user = _app.AddUser();
        var active = _app.Memberships.Add(user.Id, "Active clinic");
        _app.Memberships.Add(user.Id, "Other clinic", membershipStatus: status);

        var response = await SendAsync(user);

        Assert.Equal(active.TenantId, Assert.Single(response.Memberships).TenantId);
    }

    [Theory]
    [InlineData(TenantStatus.Inactive)]
    [InlineData(TenantStatus.Removed)]
    public async Task Excludes_memberships_in_inactive_or_removed_clinics(TenantStatus status)
    {
        var user = _app.AddUser();
        _app.Memberships.Add(user.Id, "Closed clinic", status);

        var response = await SendAsync(user);

        Assert.Empty(response.Memberships);
    }

    [Fact]
    public async Task Returns_an_empty_list_for_a_user_without_memberships()
    {
        var user = _app.AddUser();

        var response = await SendAsync(user);

        Assert.Empty(response.Memberships);
    }

    [Fact]
    public async Task Clinic_ownership_does_not_imply_platform_access()
    {
        var user = _app.AddUser();
        _app.Memberships.Add(user.Id, "Clinic", role: MembershipRole.Owner);

        var response = await SendAsync(user);

        Assert.Equal("None", response.PlatformRole);
    }

    [Fact]
    public async Task Reports_platform_admin()
    {
        var user = _app.AddUser();
        user.GrantPlatformAdmin(TestApplication.Now);

        var response = await SendAsync(user);

        Assert.Equal("Admin", response.PlatformRole);
    }

    [Fact]
    public async Task Fails_when_the_current_user_does_not_exist()
    {
        _app.CurrentUser.UserId = Guid.NewGuid();

        var result = await _app.CreateSender().Send(new GetCurrentUserQuery(), TestContext.Current.CancellationToken);

        Assert.Equal(UserErrors.NotFound, result.Error);
    }
}
