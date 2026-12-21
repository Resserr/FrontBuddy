using FrontBuddy.Domain.TenantMemberships;

namespace FrontBuddy.Application.Abstractions.Tenancy;

public interface ITenantContext
{
    Guid TenantId { get; }

    MembershipRole Role { get; }
}
