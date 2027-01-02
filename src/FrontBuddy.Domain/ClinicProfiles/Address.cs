using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.ClinicProfiles;

/// <summary>Street address as patients should read it.</summary>
public sealed record Address
{
    public const int MaximumLength = 300;

    private Address(string value)
    {
        Value = value;
    }

    public string Value { get; }

    public static Result<Address> Create(string? value)
    {
        var text = TextRules.Required(value, MaximumLength);

        return text.IsSuccess ? new Address(text.Value) : text.Error;
    }
}
