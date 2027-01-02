using FrontBuddy.Application.Abstractions.Tenancy;
using FrontBuddy.Domain.OpeningHours;
using Microsoft.EntityFrameworkCore;

namespace FrontBuddy.Infrastructure.Persistence.Repositories;

/// <summary>Scoped to the request's tenant: another clinic's exception is simply not found.</summary>
internal sealed class ScheduleExceptionRepository(FrontBuddyDbContext context, ITenantContext tenantContext)
    : IScheduleExceptionRepository
{
    private IQueryable<ScheduleException> CurrentTenant =>
        context.ScheduleExceptions.Where(exception => exception.TenantId == tenantContext.TenantId);

    public async Task<IReadOnlyList<ScheduleException>> ListFromAsync(DateOnly from, CancellationToken cancellationToken = default) =>
        await CurrentTenant.Where(exception => exception.Date >= from).OrderBy(exception => exception.Date).ToListAsync(cancellationToken);

    public Task<ScheduleException?> GetAsync(Guid id, CancellationToken cancellationToken = default) =>
        CurrentTenant.SingleOrDefaultAsync(exception => exception.Id == id, cancellationToken);

    public Task<bool> ExistsOnDateAsync(DateOnly date, Guid? exceptId, CancellationToken cancellationToken = default) =>
        CurrentTenant.AnyAsync(exception => exception.Date == date && exception.Id != exceptId, cancellationToken);

    public void Add(ScheduleException exception)
    {
        TenantGuard.EnsureCurrent(tenantContext, exception.TenantId);
        context.ScheduleExceptions.Add(exception);
    }

    public void Remove(ScheduleException exception)
    {
        TenantGuard.EnsureCurrent(tenantContext, exception.TenantId);
        context.ScheduleExceptions.Remove(exception);
    }

    public string? GetVersion(ScheduleException exception) => RowVersions.Get(context, exception);

    public void ExpectVersion(ScheduleException exception, string version)
    {
        TenantGuard.EnsureCurrent(tenantContext, exception.TenantId);
        RowVersions.Expect(context, exception, version);
    }
}
