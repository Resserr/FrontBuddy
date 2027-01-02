using FrontBuddy.Application.Abstractions.Tenancy;
using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.Tenants;

namespace FrontBuddy.Application.Knowledge;

/// <summary>"Today" in the selected clinic's time zone (never the server's or the browser's).</summary>
internal sealed class ClinicToday(ITenantContext tenantContext, ITenantRepository tenantRepository, TimeProvider timeProvider)
{
    public async Task<Result<DateOnly>> GetAsync(CancellationToken cancellationToken)
    {
        var tenant = await tenantRepository.GetByIdAsync(tenantContext.TenantId, cancellationToken);
        if (tenant is null)
        {
            return TenantErrors.ClinicNotAccessible;
        }

        return tenant.TimeZone.Today(timeProvider.GetUtcNow().UtcDateTime);
    }
}
