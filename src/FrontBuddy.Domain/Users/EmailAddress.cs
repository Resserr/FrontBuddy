using System.Net.Mail;
using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.Users;

public sealed record EmailAddress
{
    private const int MaximumLength = 254;

    private EmailAddress(string value)
    {
        Value = value;
    }

    public string Value { get; }

    public static Result<EmailAddress> Create(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return UserErrors.InvalidEmail;
        }

        var normalized = value.Trim().ToLowerInvariant();

        if (normalized.Length > MaximumLength ||
            !MailAddress.TryCreate(normalized, out var parsed) ||
            !string.Equals(parsed.Address, normalized, StringComparison.OrdinalIgnoreCase))
        {
            return UserErrors.InvalidEmail;
        }

        return new EmailAddress(normalized);
    }
}
