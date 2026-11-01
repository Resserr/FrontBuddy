using FrontBuddy.Application.Abstractions.Data;
using FrontBuddy.Domain.TenantMemberships;
using FrontBuddy.Domain.Tenants;
using FrontBuddy.Domain.Users;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace FrontBuddy.Infrastructure.Persistence;

internal sealed class FrontBuddyDbContext(DbContextOptions<FrontBuddyDbContext> options)
    : DbContext(options), IUnitOfWork
{
    private const int UniqueIndexViolation = 2601;
    private const int UniqueConstraintViolation = 2627;

    public DbSet<Tenant> Tenants => Set<Tenant>();

    public DbSet<User> Users => Set<User>();

    public DbSet<TenantMembership> TenantMemberships => Set<TenantMembership>();

    public override async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        try
        {
            return await base.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception)
            when (exception.InnerException is SqlException { Number: UniqueIndexViolation or UniqueConstraintViolation })
        {
            // Leave the unit of work clean so a later save in the same request doesn't retry the rejected insert.
            ChangeTracker.Clear();
            throw new UniqueConstraintException("A unique index or constraint was violated.", exception);
        }
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(FrontBuddyDbContext).Assembly);

        base.OnModelCreating(modelBuilder);
    }
}
