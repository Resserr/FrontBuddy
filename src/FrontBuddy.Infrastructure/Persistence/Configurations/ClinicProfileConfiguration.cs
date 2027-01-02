using FrontBuddy.Domain.ClinicProfiles;
using FrontBuddy.Domain.Tenants;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FrontBuddy.Infrastructure.Persistence.Configurations;

internal sealed class ClinicProfileConfiguration : IEntityTypeConfiguration<ClinicProfile>
{
    public void Configure(EntityTypeBuilder<ClinicProfile> builder)
    {
        builder.ToTable("ClinicProfiles");

        builder.HasKey(x => x.TenantId);

        builder.Property(x => x.TenantId).ValueGeneratedNever();

        builder.HasOne<Tenant>()
            .WithOne()
            .HasForeignKey<ClinicProfile>(x => x.TenantId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Property(x => x.City)
            .HasMaxLength(City.MaximumLength)
            .IsRequired()
            .HasConversion(value => value.Value, value => City.Create(value).Value);

        builder.Property(x => x.Address)
            .HasMaxLength(Address.MaximumLength)
            .IsRequired()
            .HasConversion(value => value.Value, value => Address.Create(value).Value);

        builder.Property(x => x.MapLink)
            .HasMaxLength(HttpsUrl.MaximumLength)
            .HasConversion(value => value!.Value, value => HttpsUrl.Create(value).Value);

        builder.Property(x => x.ReceptionPhone)
            .HasMaxLength(PhoneNumber.MaximumLength)
            .IsRequired()
            .HasConversion(value => value.Value, value => PhoneNumber.Create(value).Value);

        builder.Property(x => x.SecondPhone)
            .HasMaxLength(PhoneNumber.MaximumLength)
            .HasConversion(value => value!.Value, value => PhoneNumber.Create(value).Value);

        builder.Property(x => x.EmergencyNumber)
            .HasMaxLength(EmergencyNumber.MaximumLength)
            .IsRequired()
            .HasConversion(value => value.Value, value => EmergencyNumber.Create(value).Value);

        builder.Property(x => x.UrgentMessage)
            .HasMaxLength(UrgentMessage.MaximumLength)
            .IsRequired()
            .HasConversion(value => value.Value, value => UrgentMessage.Create(value).Value);

        builder.Property(x => x.PrivacyNoticeLink)
            .HasMaxLength(HttpsUrl.MaximumLength)
            .HasConversion(value => value!.Value, value => HttpsUrl.Create(value).Value);

        builder.Ignore(x => x.LastChangedOnUtc);

        builder.Property<byte[]>(RowVersions.PropertyName).IsRowVersion();
    }
}
