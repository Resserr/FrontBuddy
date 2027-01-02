using System.Text.RegularExpressions;
using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.ClinicProfiles;

/// <summary>A short emergency service number such as 103 or 112 (2–6 digits).</summary>
public sealed partial record EmergencyNumber
{
    public const int MaximumLength = 6;

    /// <summary>
    /// Pre-filled for a profile that was never saved. Ukraine's ambulance number: the pilot clinics are all in
    /// Ukraine and clinics have no country yet. Once saved, the value is the clinic's own data.
    /// </summary>
    public const string DefaultForNewProfile = "103";

    private EmergencyNumber(string value)
    {
        Value = value;
    }

    public string Value { get; }

    public static Result<EmergencyNumber> Create(string? value)
    {
        var trimmed = value?.Trim();

        if (string.IsNullOrEmpty(trimmed))
        {
            return TextRules.RequiredError;
        }

        return Digits().IsMatch(trimmed)
            ? new EmergencyNumber(trimmed)
            : ClinicProfileErrors.EmergencyNumberInvalid;
    }

    [GeneratedRegex(@"^\d{2,6}$")]
    private static partial Regex Digits();
}
