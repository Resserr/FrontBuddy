namespace FrontBuddy.Domain.ClinicProfiles;

/// <summary>
/// The clinic's public profile and emergency block. One per clinic; the clinic (tenant) id is its identity.
/// Holds no patient data.
/// </summary>
public sealed class ClinicProfile
{
    private ClinicProfile(Guid tenantId, DateTime createdOnUtc)
    {
        TenantId = tenantId;
        CreatedOnUtc = createdOnUtc;
    }

    public Guid TenantId { get; private set; }

    public City City { get; private set; } = null!;

    public Address Address { get; private set; } = null!;

    public HttpsUrl? MapLink { get; private set; }

    public PhoneNumber ReceptionPhone { get; private set; } = null!;

    public PhoneNumber? SecondPhone { get; private set; }

    public EmergencyNumber EmergencyNumber { get; private set; } = null!;

    public UrgentMessage UrgentMessage { get; private set; } = null!;

    public HttpsUrl? PrivacyNoticeLink { get; private set; }

    public DateTime CreatedOnUtc { get; private set; }

    public DateTime? UpdatedOnUtc { get; private set; }

    /// <summary>When the profile last changed: the last update, or its creation.</summary>
    public DateTime LastChangedOnUtc => UpdatedOnUtc ?? CreatedOnUtc;

    public static ClinicProfile Create(Guid tenantId, ProfileDetails details, DateTime utcNow)
    {
        var profile = new ClinicProfile(tenantId, utcNow);
        profile.Apply(details);
        return profile;
    }

    public void Update(ProfileDetails details, DateTime utcNow)
    {
        Apply(details);
        UpdatedOnUtc = utcNow;
    }

    private void Apply(ProfileDetails details)
    {
        City = details.City;
        Address = details.Address;
        MapLink = details.MapLink;
        ReceptionPhone = details.ReceptionPhone;
        SecondPhone = details.SecondPhone;
        EmergencyNumber = details.EmergencyNumber;
        UrgentMessage = details.UrgentMessage;
        PrivacyNoticeLink = details.PrivacyNoticeLink;
    }
}
