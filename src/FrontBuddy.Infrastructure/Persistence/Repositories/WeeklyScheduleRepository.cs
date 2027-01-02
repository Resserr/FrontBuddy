using FrontBuddy.Application.Abstractions.Tenancy;
using FrontBuddy.Domain.OpeningHours;
using Microsoft.EntityFrameworkCore;

namespace FrontBuddy.Infrastructure.Persistence.Repositories;

/// <summary>Scoped to the request's tenant.</summary>
internal sealed class WeeklyScheduleRepository(FrontBuddyDbContext context, ITenantContext tenantContext)
    : IWeeklyScheduleRepository
{
    public Task<WeeklySchedule?> GetAsync(CancellationToken cancellationToken = default) =>
        context.WeeklySchedules.SingleOrDefaultAsync(schedule => schedule.TenantId == tenantContext.TenantId, cancellationToken);

    public void Add(WeeklySchedule schedule)
    {
        TenantGuard.EnsureCurrent(tenantContext, schedule.TenantId);
        context.WeeklySchedules.Add(schedule);
    }

    public string? GetVersion(WeeklySchedule schedule) => RowVersions.Get(context, schedule);

    public void ExpectVersion(WeeklySchedule schedule, string version)
    {
        TenantGuard.EnsureCurrent(tenantContext, schedule.TenantId);
        RowVersions.Expect(context, schedule, version);
    }
}
