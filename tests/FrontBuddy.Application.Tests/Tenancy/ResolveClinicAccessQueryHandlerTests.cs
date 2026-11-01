using FrontBuddy.Application.Tenancy.ResolveClinicAccess;
using FrontBuddy.Application.Tests.TestSupport;
using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.TenantMemberships;
using FrontBuddy.Domain.Tenants;

namespace FrontBuddy.Application.Tests.Tenancy;

public sealed class ResolveClinicAccessQueryHandlerTests
{
    private readonly TestApplication _app = new();
    private readonly Guid _userId = Guid.NewGuid();

    private Task<Result<ClinicAccessResponse>> SendAsync(Guid tenantId) =>
        _app.CreateSender().Send(new ResolveClinicAccessQuery(_userId, tenantId), TestContext.Current.CancellationToken);

    [Theory]
    [InlineData(TenantStatus.Active)]
    [InlineData(TenantStatus.InProgress)]
    public async Task Accepts_an_active_membership_and_returns_the_stored_role(TenantStatus tenantStatus)
    {
        var membership = _app.Memberships.Add(_userId, "Clinic", tenantStatus, role: MembershipRole.Administrator);

        var result = await SendAsync(membership.TenantId);

        Assert.True(result.IsSuccess);
        Assert.Equal(new ClinicAccessResponse(membership.TenantId, MembershipRole.Administrator), result.Value);
    }

    [Fact]
    public async Task Rejects_a_clinic_the_user_is_not_a_member_of()
    {
        var otherUsersClinic = _app.Memberships.Add(Guid.NewGuid(), "Someone else's clinic");

        var result = await SendAsync(otherUsersClinic.TenantId);

        Assert.Same(TenantErrors.ClinicNotAccessible, result.Error);
    }

    [Fact]
    public async Task Rejects_an_unknown_clinic()
    {
        var result = await SendAsync(Guid.NewGuid());

        Assert.Same(TenantErrors.ClinicNotAccessible, result.Error);
    }

    [Theory]
    [InlineData(MembershipStatus.Inactive)]
    [InlineData(MembershipStatus.Created)]
    [InlineData(MembershipStatus.Deleted)]
    public async Task Rejects_a_membership_that_is_not_active(MembershipStatus status)
    {
        var membership = _app.Memberships.Add(_userId, "Clinic", membershipStatus: status);

        var result = await SendAsync(membership.TenantId);

        Assert.Same(TenantErrors.ClinicNotAccessible, result.Error);
    }

    [Theory]
    [InlineData(TenantStatus.Inactive)]
    [InlineData(TenantStatus.Removed)]
    public async Task Rejects_an_inactive_or_removed_clinic(TenantStatus status)
    {
        var membership = _app.Memberships.Add(_userId, "Clinic", status);

        var result = await SendAsync(membership.TenantId);

        Assert.Same(TenantErrors.ClinicNotAccessible, result.Error);
    }

    [Fact]
    public async Task Logs_the_rejection_reason_with_ids_only()
    {
        var tenantId = Guid.NewGuid();

        await SendAsync(tenantId);

        var entry = Assert.Single(_app.Logs.AppEntries, entry => entry.Message.Contains("Clinic access rejected"));
        Assert.Contains(entry.State, pair => pair.Key == "UserId" && Equals(pair.Value, _userId));
        Assert.Contains(entry.State, pair => pair.Key == "TenantId" && Equals(pair.Value, tenantId));
        Assert.Contains(entry.State, pair => pair.Key == "Reason" && Equals(pair.Value, "NoMembership"));
    }
}
