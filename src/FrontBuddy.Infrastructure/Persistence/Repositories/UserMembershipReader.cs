using FrontBuddy.Application.Abstractions.Data;
using Microsoft.EntityFrameworkCore;

namespace FrontBuddy.Infrastructure.Persistence.Repositories;

internal sealed class UserMembershipReader(FrontBuddyDbContext context) : IUserMembershipReader
{
    public async Task<IReadOnlyList<MembershipView>> GetForUserAsync(Guid userId, CancellationToken cancellationToken = default) =>
        await Query(userId, tenantId: null).ToListAsync(cancellationToken);

    public Task<MembershipView?> GetForUserAndTenantAsync(Guid userId, Guid tenantId, CancellationToken cancellationToken = default) =>
        Query(userId, tenantId).SingleOrDefaultAsync(cancellationToken);

    private IQueryable<MembershipView> Query(Guid userId, Guid? tenantId)
    {
        var memberships = context.TenantMemberships
            .AsNoTracking()
            .Where(membership => membership.UserId == userId);

        if (tenantId is not null)
        {
            memberships = memberships.Where(membership => membership.TenantId == tenantId);
        }

        return from membership in memberships
               join tenant in context.Tenants.AsNoTracking() on membership.TenantId equals tenant.Id
               select new MembershipView(
                   tenant.Id,
                   tenant.Name.Value,
                   tenant.Status,
                   membership.Status,
                   membership.Role);
    }
}
