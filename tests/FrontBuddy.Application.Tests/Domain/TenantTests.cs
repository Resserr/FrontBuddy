using FrontBuddy.Domain.TenantMemberships;
using FrontBuddy.Domain.Tenants;

namespace FrontBuddy.Application.Tests.Domain;

public sealed class TenantTests
{
    private static readonly DateTime Now = new(2026, 10, 25, 12, 0, 0, DateTimeKind.Utc);

    [Fact]
    public void Create_starts_active()
    {
        var tenant = Tenant.Create(Name.Create("Clinic").Value, ClinicTimeZone.Default, Now);

        Assert.Equal(TenantStatus.Active, tenant.Status);
        Assert.Empty(tenant.Members);
    }

    [Fact]
    public void AddMember_adds_an_invited_membership()
    {
        var tenant = Tenant.Create(Name.Create("Clinic").Value, ClinicTimeZone.Default, Now);
        var userId = Guid.NewGuid();

        var result = tenant.AddMember(userId, MembershipRole.Owner, Now);

        Assert.True(result.IsSuccess);
        var member = Assert.Single(tenant.Members);
        Assert.Equal(userId, member.UserId);
        Assert.Equal(tenant.Id, member.TenantId);
        Assert.Equal(MembershipRole.Owner, member.Role);
        Assert.Equal(MembershipStatus.Created, member.Status);
    }

    [Fact]
    public void AddMember_rejects_a_second_membership_for_the_same_user()
    {
        var tenant = Tenant.Create(Name.Create("Clinic").Value, ClinicTimeZone.Default, Now);
        var userId = Guid.NewGuid();
        tenant.AddMember(userId, MembershipRole.Owner, Now);

        var result = tenant.AddMember(userId, MembershipRole.Viewer, Now);

        Assert.True(result.IsFailure);
        Assert.Equal(TenantErrors.MemberAlreadyExists, result.Error);
        Assert.Single(tenant.Members);
    }

    [Fact]
    public void AddMember_accepts_a_different_user()
    {
        var tenant = Tenant.Create(Name.Create("Clinic").Value, ClinicTimeZone.Default, Now);
        tenant.AddMember(Guid.NewGuid(), MembershipRole.Owner, Now);

        var result = tenant.AddMember(Guid.NewGuid(), MembershipRole.Viewer, Now);

        Assert.True(result.IsSuccess);
        Assert.Equal(2, tenant.Members.Count);
    }

    [Fact]
    public void BeginOnboarding_moves_to_in_progress()
    {
        var tenant = Tenant.Create(Name.Create("Clinic").Value, ClinicTimeZone.Default, Now.AddDays(-1));

        tenant.BeginOnboarding(Now);

        Assert.Equal(TenantStatus.InProgress, tenant.Status);
        Assert.Equal(Now, tenant.UpdatedOnUtc);
    }

    [Fact]
    public void ActivateMember_and_DeactivateMember_change_the_membership_status()
    {
        var tenant = Tenant.Create(Name.Create("Clinic").Value, ClinicTimeZone.Default, Now.AddDays(-2));
        var userId = Guid.NewGuid();
        tenant.AddMember(userId, MembershipRole.Receptionist, Now.AddDays(-2));

        Assert.True(tenant.ActivateMember(userId, Now.AddDays(-1)).IsSuccess);
        var member = Assert.Single(tenant.Members);
        Assert.Equal(MembershipStatus.Active, member.Status);
        Assert.Equal(Now.AddDays(-1), member.UpdatedOnUtc);

        Assert.True(tenant.DeactivateMember(userId, Now).IsSuccess);
        Assert.Equal(MembershipStatus.Inactive, member.Status);
        Assert.Equal(Now, member.UpdatedOnUtc);
    }

    [Fact]
    public void ActivateMember_for_a_non_member_fails()
    {
        var tenant = Tenant.Create(Name.Create("Clinic").Value, ClinicTimeZone.Default, Now);

        var result = tenant.ActivateMember(Guid.NewGuid(), Now);

        Assert.Equal(TenantErrors.MemberNotFound, result.Error);
    }

    [Fact]
    public void Create_keeps_the_time_zone()
    {
        var tenant = Tenant.Create(Name.Create("Clinic").Value, ClinicTimeZone.Create("Europe/Warsaw").Value, Now);

        Assert.Equal("Europe/Warsaw", tenant.TimeZone.Value);
    }

    [Fact]
    public void Rename_changes_the_name_and_update_time()
    {
        var tenant = Tenant.Create(Name.Create("Clinic").Value, ClinicTimeZone.Default, Now.AddDays(-1));

        tenant.Rename(Name.Create("New name").Value, Now);

        Assert.Equal("New name", tenant.Name.Value);
        Assert.Equal(Now, tenant.UpdatedOnUtc);
    }

    [Fact]
    public void Rename_to_the_same_name_changes_nothing()
    {
        var tenant = Tenant.Create(Name.Create("Clinic").Value, ClinicTimeZone.Default, Now.AddDays(-1));

        tenant.Rename(Name.Create("Clinic").Value, Now);

        Assert.Null(tenant.UpdatedOnUtc);
    }
}
