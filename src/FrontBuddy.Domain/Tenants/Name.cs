using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.Tenants;

public sealed record Name
{
    public const int MaximumLength = 100;

    private Name(string value)
    {
        Value = value;
    }

    public string Value { get; }

    public static Result<Name> Create(string? value)
    {
        var trimmed = value?.Trim();

        if (string.IsNullOrEmpty(trimmed) || trimmed.Length > MaximumLength)
        {
            return TenantErrors.InvalidName;
        }

        return new Name(trimmed);
    }
}
