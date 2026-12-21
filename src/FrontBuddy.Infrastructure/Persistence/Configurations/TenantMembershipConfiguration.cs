using FrontBuddy.Domain.TenantMemberships;
using FrontBuddy.Domain.Tenants;
using FrontBuddy.Domain.Users;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FrontBuddy.Infrastructure.Persistence.Configurations;

internal sealed class TenantMembershipConfiguration : IEntityTypeConfiguration<TenantMembership>
{
    public void Configure(EntityTypeBuilder<TenantMembership> builder)
    {
        builder.ToTable("TenantMemberships");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).ValueGeneratedNever();

        builder.Property(x => x.Role)
            .HasConversion<string>()
            .HasMaxLength(20);

        builder.Property(x => x.Status)
            .HasConversion<string>()
            .HasMaxLength(20);

        builder.HasIndex(x => new { x.TenantId, x.UserId })
            .IsUnique()
            .HasDatabaseName("UX_TenantMemberships_TenantId_UserId");

        builder.HasIndex(x => x.UserId)
            .HasDatabaseName("IX_TenantMemberships_UserId");

        builder.HasOne<Tenant>()
            .WithMany(tenant => tenant.Members)
            .HasForeignKey(membership => membership.TenantId)
            .IsRequired()
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(membership => membership.UserId)
            .IsRequired()
            .OnDelete(DeleteBehavior.Restrict);
    }
}
