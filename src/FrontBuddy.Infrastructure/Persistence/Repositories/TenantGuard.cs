using FrontBuddy.Application.Abstractions.Tenancy;

namespace FrontBuddy.Infrastructure.Persistence.Repositories;

internal static class TenantGuard
{
    /// <summary>A bug, not an expected failure: handlers only ever build entities for the current tenant.</summary>
    public static void EnsureCurrent(ITenantContext tenantContext, Guid tenantId)
    {
        if (tenantId != tenantContext.TenantId)
        {
            throw new InvalidOperationException("Clinic data can only be written for the clinic of the current request.");
        }
    }
}
