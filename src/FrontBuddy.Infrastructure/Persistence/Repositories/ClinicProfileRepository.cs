using FrontBuddy.Application.Abstractions.Tenancy;
using FrontBuddy.Domain.ClinicProfiles;
using Microsoft.EntityFrameworkCore;

namespace FrontBuddy.Infrastructure.Persistence.Repositories;

/// <summary>Scoped to the request's tenant: handlers can't read or add another clinic's profile.</summary>
internal sealed class ClinicProfileRepository(FrontBuddyDbContext context, ITenantContext tenantContext)
    : IClinicProfileRepository
{
    public Task<ClinicProfile?> GetAsync(CancellationToken cancellationToken = default) =>
        context.ClinicProfiles.SingleOrDefaultAsync(profile => profile.TenantId == tenantContext.TenantId, cancellationToken);

    public void Add(ClinicProfile profile)
    {
        TenantGuard.EnsureCurrent(tenantContext, profile.TenantId);
        context.ClinicProfiles.Add(profile);
    }

    public string? GetVersion(ClinicProfile profile) => RowVersions.Get(context, profile);

    public void ExpectVersion(ClinicProfile profile, string version)
    {
        TenantGuard.EnsureCurrent(tenantContext, profile.TenantId);
        RowVersions.Expect(context, profile, version);
    }
}
