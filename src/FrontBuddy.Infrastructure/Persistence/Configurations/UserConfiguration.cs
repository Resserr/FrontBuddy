using FrontBuddy.Domain.Users;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FrontBuddy.Infrastructure.Persistence.Configurations;

internal sealed class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> builder)
    {
        builder.ToTable("Users");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).ValueGeneratedNever();

        builder.OwnsOne(x => x.ExternalIdentity, externalIdentityBuilder =>
        {
            // The value object has its own "UserId" (the subject), so bind the owner key to Id explicitly.
            externalIdentityBuilder.WithOwner().HasForeignKey("Id");

            externalIdentityBuilder.Property(e => e.Issuer)
                .HasMaxLength(ExternalIdentity.IssuerMaximumLength)
                .IsRequired();

            externalIdentityBuilder.Property(e => e.UserId)
                .HasMaxLength(ExternalIdentity.UserIdMaximumLength)
                .IsRequired();

            externalIdentityBuilder.HasIndex(e => new { e.Issuer, e.UserId })
                .IsUnique()
                .HasDatabaseName("UX_Users_ExternalIdentity");
        });

        builder.Navigation(x => x.ExternalIdentity).IsRequired();

        builder.Property(e => e.Email)
            .HasMaxLength(EmailAddress.MaximumLength)
            .IsRequired()
            .HasConversion(email => email.Value, value => EmailAddress.Create(value).Value);

        builder.HasIndex(e => e.Email)
            .IsUnique()
            .HasDatabaseName("UX_Users_Email");

        builder.Property(e => e.Status)
            .HasConversion<string>()
            .HasMaxLength(20);

        builder.Property(e => e.PlatformRole)
            .HasConversion<string>()
            .HasMaxLength(20)
            .HasDefaultValue(PlatformRole.None)
            .HasSentinel(PlatformRole.None);

        builder.Property(e => e.DisplayName)
            .HasMaxLength(DisplayName.MaximumLength)
            .IsRequired()
            .HasConversion(displayName => displayName.Value, value => DisplayName.Create(value).Value);
    }
}
