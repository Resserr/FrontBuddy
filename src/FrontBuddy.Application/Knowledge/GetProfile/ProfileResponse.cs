namespace FrontBuddy.Application.Knowledge.GetProfile;

/// <summary>
/// The selected clinic's profile. A profile that was never saved has only <see cref="ClinicName"/> and the
/// default <see cref="EmergencyNumber"/>, with <see cref="Version"/> and <see cref="UpdatedOnUtc"/> null.
/// </summary>
public sealed record ProfileResponse(
    string ClinicName,
    string? City,
    string? Address,
    string? MapLink,
    string? ReceptionPhone,
    string? SecondPhone,
    string? EmergencyNumber,
    string? UrgentMessage,
    string? PrivacyNoticeLink,
    string? Version,
    DateTime? UpdatedOnUtc);
