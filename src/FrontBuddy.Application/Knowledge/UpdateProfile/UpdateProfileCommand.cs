using FrontBuddy.Application.Abstractions.Messaging;
using FrontBuddy.Application.Knowledge.GetProfile;

namespace FrontBuddy.Application.Knowledge.UpdateProfile;

/// <summary>
/// Saves the whole profile of the selected clinic. <see cref="Version"/> is the version that was loaded,
/// or null when the profile was never saved. Empty optional fields are cleared.
/// </summary>
public sealed record UpdateProfileCommand(
    string? ClinicName,
    string? City,
    string? Address,
    string? MapLink,
    string? ReceptionPhone,
    string? SecondPhone,
    string? EmergencyNumber,
    string? UrgentMessage,
    string? PrivacyNoticeLink,
    string? Version) : ICommand<ProfileResponse>;
