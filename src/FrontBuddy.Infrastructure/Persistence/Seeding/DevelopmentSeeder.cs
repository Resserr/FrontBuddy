using FrontBuddy.Domain.ClinicProfiles;
using FrontBuddy.Domain.OpeningHours;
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

        await SeedProfileAsync(context, DevSeedData.TernopilClinicId, DevSeedData.TernopilProfile, utcNow, cancellationToken);
        await SeedProfileAsync(context, DevSeedData.LvivClinicId, DevSeedData.LvivProfile, utcNow, cancellationToken);
        await SeedWeekAsync(context, DevSeedData.TernopilClinicId, DevSeedData.TernopilWeek, utcNow, cancellationToken);
        await SeedWeekAsync(context, DevSeedData.LvivClinicId, DevSeedData.LvivWeek, utcNow, cancellationToken);
        await SeedTernopilExceptionsAsync(context, utcNow, cancellationToken);

        await context.SaveChangesAsync(cancellationToken);
    }

    private static async Task SeedProfileAsync(
        FrontBuddyDbContext context,
        Guid clinicId,
        SeedProfile seed,
        DateTime utcNow,
        CancellationToken cancellationToken)
    {
        if (await context.ClinicProfiles.AnyAsync(profile => profile.TenantId == clinicId, cancellationToken))
        {
            return;
        }

        var details = new ProfileDetails(
            City.Create(seed.City).Value,
            Address.Create(seed.Address).Value,
            HttpsUrl.Create(seed.MapLink).Value,
            PhoneNumber.Create(seed.ReceptionPhone).Value,
            seed.SecondPhone is null ? null : PhoneNumber.Create(seed.SecondPhone).Value,
            EmergencyNumber.Create(seed.EmergencyNumber).Value,
            UrgentMessage.Create(seed.UrgentMessage).Value,
            seed.PrivacyNoticeLink is null ? null : HttpsUrl.Create(seed.PrivacyNoticeLink).Value);

        context.ClinicProfiles.Add(ClinicProfile.Create(clinicId, details, utcNow));
    }

    private static async Task SeedWeekAsync(
        FrontBuddyDbContext context,
        Guid clinicId,
        (bool Closed, (string Start, string End)[] Intervals)[] week,
        DateTime utcNow,
        CancellationToken cancellationToken)
    {
        if (await context.WeeklySchedules.AnyAsync(schedule => schedule.TenantId == clinicId, cancellationToken))
        {
            return;
        }

        var days = WeeklySchedule.DayOrder
            .Select((day, index) => new DaySchedule(day, Hours(week[index].Closed, week[index].Intervals)))
            .ToList();

        context.WeeklySchedules.Add(WeeklySchedule.Create(clinicId, days, utcNow).Value);
    }

    /// <summary>Four exceptions in the coming months, like the Hours artboard. Added only when the clinic has none.</summary>
    private static async Task SeedTernopilExceptionsAsync(FrontBuddyDbContext context, DateTime utcNow, CancellationToken cancellationToken)
    {
        var clinicId = DevSeedData.TernopilClinicId;
        if (await context.ScheduleExceptions.AnyAsync(exception => exception.TenantId == clinicId, cancellationToken))
        {
            return;
        }

        var today = ClinicTimeZone.Default.Today(utcNow);
        var seeds = new (DateOnly Date, string Name, bool Closed)[]
        {
            (NextDayOfMonth(today, 4), "Санітарний день", true),
            (NextDayOfMonth(today, 20), "Навчання лікарів", false),
            (NextDate(today, 12, 25), "Різдво", true),
            (NextDate(today, 12, 31), "Скорочений день", false),
        };

        foreach (var (date, name, closed) in seeds.DistinctBy(seed => seed.Date))
        {
            var hours = Hours(closed, closed ? [] : [("09:00", "14:00")]);
            context.ScheduleExceptions.Add(
                ScheduleException.Create(clinicId, date, ExceptionName.Create(name).Value, hours, today, utcNow).Value);
        }
    }

    private static DailyHours Hours(bool closed, (string Start, string End)[] intervals) =>
        DailyHours.Create(closed, intervals.Select(interval => ((string?)interval.Start, (string?)interval.End)).ToList()).Value;

    private static DateOnly NextDayOfMonth(DateOnly today, int day)
    {
        var candidate = new DateOnly(today.Year, today.Month, day);
        return candidate >= today ? candidate : candidate.AddMonths(1);
    }

    private static DateOnly NextDate(DateOnly today, int month, int day)
    {
        var candidate = new DateOnly(today.Year, month, day);
        return candidate >= today ? candidate : candidate.AddYears(1);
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
            clinic = Tenant.Create(clinicId, Name.Create(clinicName).Value, ClinicTimeZone.Default, utcNow);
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
