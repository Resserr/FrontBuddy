using FrontBuddy.Application.Abstractions.Tenancy;
using FrontBuddy.Domain.TenantMemberships;

namespace FrontBuddy.Application.Tests.TestSupport;

internal sealed class FakeTenantContext : ITenantContext
{
    public Guid TenantId { get; set; } = Guid.NewGuid();

    public MembershipRole Role { get; set; } = MembershipRole.Owner;
}
