using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.ClinicProfiles;

/// <summary>An absolute <c>https://</c> link (map, privacy notice).</summary>
public sealed record HttpsUrl
{
    public const int MaximumLength = 2000;

    private HttpsUrl(string value)
    {
        Value = value;
    }

    public string Value { get; }

    public static Result<HttpsUrl> Create(string? value)
    {
        var text = TextRules.Required(value, MaximumLength);
        if (text.IsFailure)
        {
            return text.Error;
        }

        if (!Uri.TryCreate(text.Value, UriKind.Absolute, out var uri) || string.IsNullOrEmpty(uri.Host))
        {
            return ClinicProfileErrors.LinkInvalid;
        }

        if (uri.Scheme != Uri.UriSchemeHttps)
        {
            return ClinicProfileErrors.LinkNotHttps;
        }

        return new HttpsUrl(text.Value);
    }
}
