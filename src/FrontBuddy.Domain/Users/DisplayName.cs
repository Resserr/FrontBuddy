using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.Users;

public sealed record DisplayName
{
    public const int MaximumLength = 200;

    private DisplayName(string value)
    {
        Value = value;
    }

    public string Value { get; }

    public static Result<DisplayName> Create(string? value)
    {
        var trimmed = value?.Trim();

        if (string.IsNullOrEmpty(trimmed) || trimmed.Length > MaximumLength)
        {
            return UserErrors.InvalidDisplayName;
        }

        return new DisplayName(trimmed);
    }
}
