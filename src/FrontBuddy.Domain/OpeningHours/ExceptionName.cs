using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.OpeningHours;

/// <summary>Short label of a date exception, e.g. "Різдво" or "Санітарний день".</summary>
public sealed record ExceptionName
{
    public const int MaximumLength = 100;

    private ExceptionName(string value)
    {
        Value = value;
    }

    public string Value { get; }

    public static Result<ExceptionName> Create(string? value)
    {
        var text = TextRules.Required(value, MaximumLength);

        return text.IsSuccess ? new ExceptionName(text.Value) : text.Error;
    }
}
