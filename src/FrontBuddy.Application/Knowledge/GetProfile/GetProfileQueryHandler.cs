using FrontBuddy.Application.Abstractions.Messaging;
using FrontBuddy.Application.Abstractions.Tenancy;
using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.ClinicProfiles;
using FrontBuddy.Domain.Tenants;

namespace FrontBuddy.Application.Knowledge.GetProfile;

internal sealed class GetProfileQueryHandler(
    ITenantContext tenantContext,
    ITenantRepository tenantRepository,
    IClinicProfileRepository profileRepository)
    : IQueryHandler<GetProfileQuery, ProfileResponse>
{
    public async Task<Result<ProfileResponse>> Handle(GetProfileQuery request, CancellationToken cancellationToken)
    {
        var tenant = await tenantRepository.GetByIdAsync(tenantContext.TenantId, cancellationToken);
        if (tenant is null)
        {
            return TenantErrors.ClinicNotAccessible;
        }

        var profile = await profileRepository.GetAsync(cancellationToken);

        return ProfileMapping.ToResponse(tenant, profile, profile is null ? null : profileRepository.GetVersion(profile));
    }
}
