using FrontBuddy.Domain.OpeningHours;
using FrontBuddy.Domain.Tenants;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FrontBuddy.Infrastructure.Persistence.Configurations;

internal sealed class WeeklyScheduleConfiguration : IEntityTypeConfiguration<WeeklySchedule>
{
    public void Configure(EntityTypeBuilder<WeeklySchedule> builder)
    {
        builder.ToTable("ClinicWeeklySchedules");

        builder.HasKey(x => x.TenantId);

        builder.Property(x => x.TenantId).ValueGeneratedNever();

        builder.HasOne<Tenant>()
            .WithOne()
            .HasForeignKey<WeeklySchedule>(x => x.TenantId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Property(x => x.Days)
            .HasColumnType("nvarchar(max)")
            .IsRequired()
            .HasConversion(OpeningHoursJson.DaysConverter, OpeningHoursJson.DaysComparer);

        builder.Ignore(x => x.LastChangedOnUtc);

        builder.Property<byte[]>(RowVersions.PropertyName).IsRowVersion();
    }
}
