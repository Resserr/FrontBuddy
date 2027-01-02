using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.OpeningHours;

/// <summary>
/// The clinic's regular week: each of the seven days exactly once, stored Monday first. One per clinic;
/// date exceptions take priority over it. Holds no patient data.
/// </summary>
public sealed class WeeklySchedule
{
    /// <summary>Monday first, as staff read a week in the pilot's locale and in the designs.</summary>
    public static readonly IReadOnlyList<DayOfWeek> DayOrder =
    [
        DayOfWeek.Monday, DayOfWeek.Tuesday, DayOfWeek.Wednesday, DayOfWeek.Thursday,
        DayOfWeek.Friday, DayOfWeek.Saturday, DayOfWeek.Sunday,
    ];

    private WeeklySchedule(Guid tenantId, IReadOnlyList<DaySchedule> days, DateTime createdOnUtc)
    {
        TenantId = tenantId;
        Days = days;
        CreatedOnUtc = createdOnUtc;
    }

    public Guid TenantId { get; private set; }

    public IReadOnlyList<DaySchedule> Days { get; private set; }

    public DateTime CreatedOnUtc { get; private set; }

    public DateTime? UpdatedOnUtc { get; private set; }

    public DateTime LastChangedOnUtc => UpdatedOnUtc ?? CreatedOnUtc;

    public static Result<WeeklySchedule> Create(Guid tenantId, IReadOnlyCollection<DaySchedule> days, DateTime utcNow)
    {
        var ordered = Order(days);
        return ordered.IsSuccess ? new WeeklySchedule(tenantId, ordered.Value, utcNow) : ordered.Error;
    }

    public Result Replace(IReadOnlyCollection<DaySchedule> days, DateTime utcNow)
    {
        var ordered = Order(days);
        if (ordered.IsFailure)
        {
            return ordered.Error;
        }

        Days = ordered.Value;
        UpdatedOnUtc = utcNow;
        return Result.Success();
    }

    public DailyHours HoursOn(DayOfWeek day) => Days.Single(schedule => schedule.Day == day).Hours;

    private static Result<IReadOnlyList<DaySchedule>> Order(IReadOnlyCollection<DaySchedule> days)
    {
        if (days.Count != DayOrder.Count || days.Select(day => day.Day).Distinct().Count() != DayOrder.Count)
        {
            return OpeningHoursErrors.DaysIncomplete;
        }

        return DayOrder.Select(day => days.Single(schedule => schedule.Day == day)).ToList();
    }
}
