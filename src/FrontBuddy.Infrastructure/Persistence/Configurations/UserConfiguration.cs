using FrontBuddy.Domain.Users;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FrontBuddy.Infrastructure.Persistence.Configurations;

public class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> builder)
    {
        builder.ToTable("Users");

        builder.HasKey(x => x.Id);

        builder.OwnsOne(x => x.ExternalIdentity, externalIdentityBuilder =>
        {
            externalIdentityBuilder.Property(e => e.Issuer)
                .HasMaxLength(200);

            externalIdentityBuilder.Property(e => e.UserId)
                .HasMaxLength(250);
        });

        builder.Property(e => e.Email)
            .HasMaxLength(200)
            .HasConversion(email => email.Value, value => EmailAddress.Create(value));

        builder.Property(e => e.Status)
            .HasConversion<int>();

        builder.Property(e => e.DisplayName)
            .HasMaxLength(200)
            .HasConversion(displayName => displayName.Value, value => new DisplayName(value));
    }
}
