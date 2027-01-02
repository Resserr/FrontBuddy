using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.ClinicProfiles;

/// <summary>The clinic's city.</summary>
public sealed record City
{
    public const int MaximumLength = 100;

    private City(string value)
    {
        Value = value;
    }

    public string Value { get; }

    public static Result<City> Create(string? value)
    {
        var text = TextRules.Required(value, MaximumLength);

        return text.IsSuccess ? new City(text.Value) : text.Error;
    }
}
