using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.OpeningHours;

namespace FrontBuddy.Application.Knowledge;

/// <summary>Validated fields of a create or update exception request.</summary>
internal sealed record ScheduleExceptionInput(DateOnly Date, ExceptionName Name, DailyHours Hours)
{
    /// <summary>Every invalid field at once: <c>date</c>, <c>name</c>, <c>intervals[j]</c> or <c>intervals</c>.</summary>
    public static Result<ScheduleExceptionInput> Parse(string? date, string? name, bool closed, IReadOnlyList<IntervalInput>? intervals)
    {
        var errors = new ValidationErrorBuilder();
        var parsedDate = HoursMapping.ParseDate(errors, date);
        var parsedName = errors.Collect("name", ExceptionName.Create(name));
        var hours = HoursMapping.Collect(errors, string.Empty, closed, intervals, wholeValueField: "intervals");

        if (errors.HasErrors)
        {
            return errors.Build();
        }

        return new ScheduleExceptionInput(parsedDate!.Value, parsedName!, hours!);
    }
}
