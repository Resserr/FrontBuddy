using FrontBuddy.Domain.Tenants;

namespace FrontBuddy.Domain.TenantMemberships;

public static class MembershipAccess
{
    public static bool IsAccessible(MembershipStatus membershipStatus, TenantStatus tenantStatus) =>
        membershipStatus == MembershipStatus.Active &&
        tenantStatus is TenantStatus.Active or TenantStatus.InProgress;
}
