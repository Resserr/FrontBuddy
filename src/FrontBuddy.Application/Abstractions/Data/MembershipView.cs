using FrontBuddy.Domain.TenantMemberships;
using FrontBuddy.Domain.Tenants;

namespace FrontBuddy.Application.Abstractions.Data;

public sealed record MembershipView(
    Guid TenantId,
    string TenantName,
    TenantStatus TenantStatus,
    MembershipStatus MembershipStatus,
    MembershipRole Role);
