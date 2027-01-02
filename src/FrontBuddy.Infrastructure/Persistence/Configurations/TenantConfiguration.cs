using FrontBuddy.Domain.Tenants;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FrontBuddy.Infrastructure.Persistence.Configurations;

internal sealed class TenantConfiguration : IEntityTypeConfiguration<Tenant>
{
    public void Configure(EntityTypeBuilder<Tenant> builder)
    {
        builder.ToTable("Tenants");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).ValueGeneratedNever();

        builder.Property(x => x.Name)
            .HasMaxLength(Name.MaximumLength)
            .IsRequired()
            .HasConversion(name => name.Value, value => Name.Create(value).Value);

        builder.Property(x => x.TimeZone)
            .HasMaxLength(ClinicTimeZone.MaximumLength)
            .IsRequired()
            .HasConversion(timeZone => timeZone.Value, value => ClinicTimeZone.Create(value).Value);

        builder.Property(x => x.Status)
            .HasConversion<string>()
            .HasMaxLength(20);
    }
}
