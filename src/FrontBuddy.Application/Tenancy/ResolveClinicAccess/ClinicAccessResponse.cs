using FrontBuddy.Domain.TenantMemberships;

namespace FrontBuddy.Application.Tenancy.ResolveClinicAccess;

public sealed record ClinicAccessResponse(Guid TenantId, MembershipRole Role);
