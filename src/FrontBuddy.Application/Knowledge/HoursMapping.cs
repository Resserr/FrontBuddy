using FrontBuddy.Application.Knowledge.GetOpeningHours;
using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.OpeningHours;

namespace FrontBuddy.Application.Knowledge;

/// <summary>Request input for one day or one exception's intervals.</summary>
public sealed record IntervalInput(string? Start, string? End);

/// <summary>Request input for one weekday.</summary>
public sealed record DayInput(string? Day, bool Closed, IReadOnlyList<IntervalInput>? Intervals);

internal static class HoursMapping
{
    private static readonly Dictionary<string, DayOfWeek> DaysByName =
        Enum.GetValues<DayOfWeek>().ToDictionary(day => Name(day), StringComparer.OrdinalIgnoreCase);

    public static string Name(DayOfWeek day) => day.ToString().ToLowerInvariant();

    public static DayOfWeek? ParseDay(string? name) =>
        name is not null && DaysByName.TryGetValue(name, out var day) ? day : null;

    public static IReadOnlyList<IntervalResponse> ToResponse(DailyHours hours) =>
        hours.Intervals.Select(interval => new IntervalResponse(interval.Start, interval.End)).ToList();

    public static ScheduleExceptionResponse ToResponse(ScheduleException exception, string? version) => new(
        exception.Id,
        exception.Date,
        exception.Name.Value,
        exception.Hours.IsClosed,
        ToResponse(exception.Hours),
        version,
        exception.LastChangedOnUtc);

    /// <summary><c>yyyy-MM-dd</c> only; anything else is reported as <c>Exception.InvalidDate</c>.</summary>
    public static DateOnly? ParseDate(ValidationErrorBuilder errors, string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            errors.Add("date", TextRules.RequiredError);
            return null;
        }

        if (DateOnly.TryParseExact(value.Trim(), "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.None, out var date))
        {
            return date;
        }

        errors.Add("date", ScheduleExceptionErrors.InvalidDate);
        return null;
    }

    public static WeeklyScheduleResponse ToResponse(WeeklySchedule schedule, string? version) => new(
        schedule.Days.Select(day => new DayResponse(Name(day.Day), day.Hours.IsClosed, ToResponse(day.Hours))).ToList(),
        version,
        schedule.LastChangedOnUtc);

    /// <summary>
    /// Builds one day's hours, recording failures under <paramref name="prefix"/> (e.g. <c>days[2]</c> →
    /// <c>days[2].intervals[1]</c>) and whole-day errors on <paramref name="wholeValueField"/> (default: the prefix).
    /// </summary>
    public static DailyHours? Collect(
        ValidationErrorBuilder errors,
        string prefix,
        bool closed,
        IReadOnlyList<IntervalInput>? intervals,
        string? wholeValueField = null)
    {
        var result = DailyHours.Create(closed, (intervals ?? []).Select(interval => (interval.Start, interval.End)).ToList());
        if (result.IsSuccess)
        {
            return result.Value;
        }

        if (result.Error is ValidationError validation)
        {
            errors.Include(prefix, validation, wholeValueField);
        }
        else
        {
            errors.Add(prefix, result.Error);
        }

        return null;
    }
}
