namespace FrontBuddy.Domain.Abstractions;

/// <summary>Shared rules for free-text fields: trimmed, not empty, at most a given length.</summary>
public static class TextRules
{
    public static readonly Error RequiredError = new("Field.Required", "The field is required.", ErrorType.Validation);

    public static readonly Error TooLongError = new("Field.TooLong", "The text is too long.", ErrorType.Validation);

    public static Result<string> Required(string? value, int maximumLength)
    {
        var trimmed = value?.Trim();

        if (string.IsNullOrEmpty(trimmed))
        {
            return RequiredError;
        }

        if (trimmed.Length > maximumLength)
        {
            return TooLongError;
        }

        return trimmed;
    }
}
