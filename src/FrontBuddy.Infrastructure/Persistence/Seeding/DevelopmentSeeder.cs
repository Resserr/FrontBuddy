using FrontBuddy.Domain.TenantMemberships;
using FrontBuddy.Domain.Tenants;
using FrontBuddy.Domain.Users;
using Microsoft.EntityFrameworkCore;

namespace FrontBuddy.Infrastructure.Persistence.Seeding;

/// <summary>
/// Inserts whatever part of <see cref="DevSeedData"/> is missing. Never overwrites existing rows.
/// </summary>
internal static class DevelopmentSeeder
{
    public static async Task SeedAsync(FrontBuddyDbContext context, DateTime utcNow, CancellationToken cancellationToken)
    {
        if (!await context.Users.AnyAsync(user => user.Id == DevSeedData.AdminUserId, cancellationToken))
        {
            var admin = User.Create(
                DevSeedData.AdminUserId,
                ExternalIdentity.Create(DevSeedData.Issuer, DevSeedData.AdminSubject).Value,
                EmailAddress.Create(DevSeedData.AdminEmail).Value,
                DisplayName.Create(DevSeedData.AdminDisplayName).Value,
                utcNow);
            admin.Activate(utcNow);
            admin.GrantPlatformAdmin(utcNow);
            context.Users.Add(admin);
        }

        await SeedClinicAsync(context, DevSeedData.TernopilClinicId, DevSeedData.TernopilClinicName, onboarding: false, MembershipRole.Owner, utcNow, cancellationToken);
        await SeedClinicAsync(context, DevSeedData.LvivClinicId, DevSeedData.LvivClinicName, onboarding: true, MembershipRole.Receptionist, utcNow, cancellationToken);

        await context.SaveChangesAsync(cancellationToken);
    }

    private static async Task SeedClinicAsync(
        FrontBuddyDbContext context,
        Guid clinicId,
        string clinicName,
        bool onboarding,
        MembershipRole adminRole,
        DateTime utcNow,
        CancellationToken cancellationToken)
    {
        var clinic = await context.Tenants
            .Include(tenant => tenant.Members)
            .SingleOrDefaultAsync(tenant => tenant.Id == clinicId, cancellationToken);

        if (clinic is null)
        {
            clinic = Tenant.Create(clinicId, Name.Create(clinicName).Value, utcNow);
            if (onboarding)
            {
                clinic.BeginOnboarding(utcNow);
            }

            context.Tenants.Add(clinic);
        }

        if (clinic.AddMember(DevSeedData.AdminUserId, adminRole, utcNow).IsSuccess)
        {
            clinic.ActivateMember(DevSeedData.AdminUserId, utcNow);
        }
    }
}
