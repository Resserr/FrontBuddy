using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.ClinicProfiles;

public static class ClinicProfileErrors
{
    public static readonly Error PhoneInvalid = new(
        "Phone.Invalid",
        "The phone number must be an international number with a country code.",
        ErrorType.Validation);

    public static readonly Error EmergencyNumberInvalid = new(
        "EmergencyNumber.Invalid",
        "The emergency number must have 2 to 6 digits.",
        ErrorType.Validation);

    public static readonly Error LinkInvalid = new(
        "Link.Invalid",
        "The link is not a valid absolute URL.",
        ErrorType.Validation);

    public static readonly Error LinkNotHttps = new(
        "Link.NotHttps",
        "The link must start with https://.",
        ErrorType.Validation);
}
