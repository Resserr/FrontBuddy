using FrontBuddy.Domain.ClinicProfiles;
using FrontBuddy.Domain.Tenants;

namespace FrontBuddy.Application.Knowledge.GetProfile;

internal static class ProfileMapping
{
    public static ProfileResponse ToResponse(Tenant tenant, ClinicProfile? profile, string? version) =>
        profile is null
            ? new ProfileResponse(
                tenant.Name.Value,
                City: null,
                Address: null,
                MapLink: null,
                ReceptionPhone: null,
                SecondPhone: null,
                EmergencyNumber.DefaultForNewProfile,
                UrgentMessage: null,
                PrivacyNoticeLink: null,
                Version: null,
                UpdatedOnUtc: null)
            : new ProfileResponse(
                tenant.Name.Value,
                profile.City.Value,
                profile.Address.Value,
                profile.MapLink?.Value,
                profile.ReceptionPhone.Value,
                profile.SecondPhone?.Value,
                profile.EmergencyNumber.Value,
                profile.UrgentMessage.Value,
                profile.PrivacyNoticeLink?.Value,
                version,
                profile.LastChangedOnUtc);
}
