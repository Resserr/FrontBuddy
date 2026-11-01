using FrontBuddy.Domain.Tenants;
using Microsoft.EntityFrameworkCore;

namespace FrontBuddy.Infrastructure.Persistence.Repositories;

internal sealed class TenantRepository(FrontBuddyDbContext context) : ITenantRepository
{
    private readonly FrontBuddyDbContext _context = context;

    public async Task<Tenant?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        return await _context.Tenants
                    .SingleOrDefaultAsync(tenant => tenant.Id == id);
    }
}
