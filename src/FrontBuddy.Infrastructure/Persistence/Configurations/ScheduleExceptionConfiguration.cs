using FrontBuddy.Domain.OpeningHours;
using FrontBuddy.Domain.Tenants;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FrontBuddy.Infrastructure.Persistence.Configurations;

internal sealed class ScheduleExceptionConfiguration : IEntityTypeConfiguration<ScheduleException>
{
    public void Configure(EntityTypeBuilder<ScheduleException> builder)
    {
        builder.ToTable("ClinicScheduleExceptions");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).ValueGeneratedNever();

        builder.HasOne<Tenant>()
            .WithMany()
            .HasForeignKey(x => x.TenantId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Property(x => x.Date).HasColumnType("date");

        builder.Property(x => x.Name)
            .HasMaxLength(ExceptionName.MaximumLength)
            .IsRequired()
            .HasConversion(value => value.Value, value => ExceptionName.Create(value).Value);

        builder.Property(x => x.Hours)
            .HasColumnType("nvarchar(max)")
            .IsRequired()
            .HasConversion(OpeningHoursJson.HoursConverter, OpeningHoursJson.HoursComparer);

        builder.Ignore(x => x.LastChangedOnUtc);

        builder.HasIndex(x => new { x.TenantId, x.Date })
            .IsUnique()
            .HasDatabaseName("IX_ClinicScheduleExceptions_TenantId_Date");

        builder.Property<byte[]>(RowVersions.PropertyName).IsRowVersion();
    }
}
