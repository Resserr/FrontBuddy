using System.Text.RegularExpressions;
using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.ClinicProfiles;

/// <summary>
/// An international phone number, stored normalised as E.164 (e.g. <c>+380352521470</c>).
/// Spaces, dashes, brackets and dots are accepted on input and removed.
/// </summary>
public sealed partial record PhoneNumber
{
    public const int MaximumLength = 16;

    private PhoneNumber(string value)
    {
        Value = value;
    }

    public string Value { get; }

    public static Result<PhoneNumber> Create(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return TextRules.RequiredError;
        }

        var normalised = Separators().Replace(value, string.Empty);

        return E164().IsMatch(normalised)
            ? new PhoneNumber(normalised)
            : ClinicProfileErrors.PhoneInvalid;
    }

    [GeneratedRegex(@"[\s\-().]")]
    private static partial Regex Separators();

    [GeneratedRegex(@"^\+[1-9]\d{7,14}$")]
    private static partial Regex E164();
}
