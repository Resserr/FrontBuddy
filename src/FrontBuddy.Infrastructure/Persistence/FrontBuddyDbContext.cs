using FrontBuddy.Domain.Tenants;
using Microsoft.EntityFrameworkCore;

namespace FrontBuddy.Infrastructure.Persistence;

public class FrontBuddyDbContext : DbContext
{
    public DbSet<Tenant> Tenants => Set<Tenant>();
    public FrontBuddyDbContext(DbContextOptions<FrontBuddyDbContext> options)
    : base(options)
    {}

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(FrontBuddyDbContext).Assembly);

        base.OnModelCreating(modelBuilder);
    }
    
}
