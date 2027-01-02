using FrontBuddy.Domain.TenantMemberships;

namespace FrontBuddy.Application.Tests.TenantMemberships;

public sealed class ClinicPermissionsTests
{
    [Theory]
    [InlineData(MembershipRole.Owner, true)]
    [InlineData(MembershipRole.Administrator, true)]
    [InlineData(MembershipRole.Receptionist, false)]
    [InlineData(MembershipRole.Viewer, false)]
    public void Only_owner_and_administrator_manage_knowledge(MembershipRole role, bool allowed)
    {
        Assert.Equal(allowed, ClinicPermissions.IsAllowed(ClinicPermission.ManageKnowledge, role));
    }
}
