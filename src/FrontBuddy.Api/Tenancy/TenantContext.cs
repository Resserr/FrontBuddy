using FrontBuddy.Application.Abstractions.Tenancy;
using FrontBuddy.Domain.TenantMemberships;

namespace FrontBuddy.Api.Tenancy;

internal sealed class TenantContext : ITenantContext
{
    private Resolved? _resolved;

    public Guid TenantId => Value.TenantId;

    public MembershipRole Role => Value.Role;

    public bool IsResolved => _resolved is not null;

    private Resolved Value => _resolved ?? throw new InvalidOperationException(
        "The tenant has not been resolved. Clinic-scoped endpoints must be mapped with RequireClinic().");

    public void Set(Guid tenantId, MembershipRole role) => _resolved = new Resolved(tenantId, role);

    private sealed record Resolved(Guid TenantId, MembershipRole Role);
}
