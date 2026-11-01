using FrontBuddy.Domain.TenantMemberships;
using FrontBuddy.Domain.Tenants;

namespace FrontBuddy.Application.Tests.TenantMemberships;

public sealed class MembershipAccessTests
{
    public static TheoryData<MembershipStatus, TenantStatus> AllCombinations()
    {
        var data = new TheoryData<MembershipStatus, TenantStatus>();
        foreach (var membership in Enum.GetValues<MembershipStatus>())
        {
            foreach (var tenant in Enum.GetValues<TenantStatus>())
            {
                data.Add(membership, tenant);
            }
        }

        return data;
    }

    [Theory]
    [MemberData(nameof(AllCombinations))]
    public void Only_active_memberships_in_active_or_onboarding_clinics_are_accessible(MembershipStatus membership, TenantStatus tenant)
    {
        var expected = membership == MembershipStatus.Active
            && (tenant == TenantStatus.Active || tenant == TenantStatus.InProgress);

        Assert.Equal(expected, MembershipAccess.IsAccessible(membership, tenant));
    }
}
