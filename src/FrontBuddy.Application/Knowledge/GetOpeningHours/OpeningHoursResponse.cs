namespace FrontBuddy.Application.Knowledge.GetOpeningHours;

/// <summary>The clinic's time zone, weekly schedule (null when never saved) and date exceptions.</summary>
public sealed record OpeningHoursResponse(
    string TimeZone,
    WeeklyScheduleResponse? Weekly,
    IReadOnlyList<ScheduleExceptionResponse> Exceptions);

/// <summary>Seven days, Monday first.</summary>
public sealed record WeeklyScheduleResponse(IReadOnlyList<DayResponse> Days, string? Version, DateTime UpdatedOnUtc);

/// <summary><paramref name="Day"/> is <c>monday</c> … <c>sunday</c>.</summary>
public sealed record DayResponse(string Day, bool Closed, IReadOnlyList<IntervalResponse> Intervals);

/// <summary>Local times <c>HH:mm</c>; the end may be <c>24:00</c>.</summary>
public sealed record IntervalResponse(string Start, string End);

/// <summary><paramref name="Date"/> is <c>yyyy-MM-dd</c> in the clinic's time zone.</summary>
public sealed record ScheduleExceptionResponse(
    Guid Id,
    DateOnly Date,
    string Name,
    bool Closed,
    IReadOnlyList<IntervalResponse> Intervals,
    string? Version,
    DateTime UpdatedOnUtc);
