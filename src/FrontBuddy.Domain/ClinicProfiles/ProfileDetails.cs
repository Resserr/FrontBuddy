namespace FrontBuddy.Domain.ClinicProfiles;

/// <summary>Everything on the clinic profile except the clinic name (which lives on the tenant).</summary>
public sealed record ProfileDetails(
    City City,
    Address Address,
    HttpsUrl? MapLink,
    PhoneNumber ReceptionPhone,
    PhoneNumber? SecondPhone,
    EmergencyNumber EmergencyNumber,
    UrgentMessage UrgentMessage,
    HttpsUrl? PrivacyNoticeLink);
