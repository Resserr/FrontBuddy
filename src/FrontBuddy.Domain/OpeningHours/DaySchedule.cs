namespace FrontBuddy.Domain.OpeningHours;

/// <summary>One weekday's regular opening hours.</summary>
public sealed record DaySchedule(DayOfWeek Day, DailyHours Hours);
