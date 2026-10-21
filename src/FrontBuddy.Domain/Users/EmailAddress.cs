using System.Net.Mail;

namespace FrontBuddy.Domain.Users;

public record class EmailAddress
{
    private const int MaximumLength = 254; 
    private EmailAddress(string value)
    {
        Value = value;
    }
    public string Value { get; }

    public static EmailAddress Create(string value)
    {
        if (string.IsNullOrEmpty(value))
        {
            throw new ArgumentNullException();
        }

        var normalized = value.Trim().ToLowerInvariant();

        if (normalized.Length > MaximumLength ||
            !MailAddress.TryCreate(normalized, out var parsed) ||
            !string.Equals(
                parsed.Address,
                normalized,
                StringComparison.OrdinalIgnoreCase))
        {
            throw new ArgumentException(
                "Email address is invalid.",
                nameof(value));
        }

        return new EmailAddress(normalized);
    }
}