namespace FrontBuddy.Domain.Abstractions;

/// <summary>One invalid input field and the stable code the client translates.</summary>
public sealed record FieldError(string Field, string Code);

/// <summary>
/// Several invalid fields reported at once (FR-014). Maps to 400 with an <c>errors</c> list.
/// </summary>
public sealed record ValidationError(IReadOnlyList<FieldError> Errors)
    : Error(ValidationError.ErrorCode, "One or more fields are invalid.", ErrorType.Validation)
{
    public const string ErrorCode = "Validation.Failed";
}

/// <summary>
/// Collects field failures while value objects are built, so every invalid field is reported together.
/// </summary>
public sealed class ValidationErrorBuilder
{
    private readonly List<FieldError> _errors = [];

    public bool HasErrors => _errors.Count > 0;

    public void Add(string field, Error error) => _errors.Add(new FieldError(field, error.Code));

    public void Add(string field, Result result)
    {
        if (result.IsFailure)
        {
            Add(field, result.Error);
        }
    }

    /// <summary>Returns the value, or null after recording the failure under <paramref name="field"/>.</summary>
    public T? Collect<T>(string field, Result<T> result)
        where T : class
    {
        if (result.IsSuccess)
        {
            return result.Value;
        }

        Add(field, result.Error);
        return null;
    }

    /// <summary>Empty or whitespace input is a valid "not set"; anything else must pass <paramref name="create"/>.</summary>
    public T? CollectOptional<T>(string field, string? raw, Func<string, Result<T>> create)
        where T : class =>
        string.IsNullOrWhiteSpace(raw) ? null : Collect(field, create(raw));

    /// <summary>
    /// Adds the field errors of a nested value under <paramref name="prefix"/>: <c>intervals[1]</c> becomes
    /// <c>days[2].intervals[1]</c>. An error about the nested value as a whole (no field) is reported on
    /// <paramref name="wholeValueField"/>, or on the prefix when that is not given.
    /// </summary>
    public void Include(string prefix, ValidationError nested, string? wholeValueField = null)
    {
        foreach (var error in nested.Errors)
        {
            var field = error.Field.Length == 0 ? wholeValueField ?? prefix
                : prefix.Length == 0 ? error.Field
                : $"{prefix}.{error.Field}";
            _errors.Add(error with { Field = field });
        }
    }

    public ValidationError Build() => new(_errors.ToList());
}
