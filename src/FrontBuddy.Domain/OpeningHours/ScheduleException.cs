using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.OpeningHours;

/// <summary>
/// A date when the clinic is closed or keeps different hours. Replaces the weekly schedule for that date.
/// At most one per date per clinic. Holds no patient data.
/// </summary>
public sealed class ScheduleException : Entity
{
    private ScheduleException(Guid id, Guid tenantId, DateOnly date, ExceptionName name, DailyHours hours, DateTime createdOnUtc)
        : base(id)
    {
        TenantId = tenantId;
        Date = date;
        Name = name;
        Hours = hours;
        CreatedOnUtc = createdOnUtc;
    }

    public Guid TenantId { get; private set; }

    /// <summary>Calendar date in the clinic's time zone.</summary>
    public DateOnly Date { get; private set; }

    public ExceptionName Name { get; private set; }

    public DailyHours Hours { get; private set; }

    public DateTime CreatedOnUtc { get; private set; }

    public DateTime? UpdatedOnUtc { get; private set; }

    public DateTime LastChangedOnUtc => UpdatedOnUtc ?? CreatedOnUtc;

    /// <param name="today">Today in the clinic's time zone: new exceptions can't be earlier.</param>
    public static Result<ScheduleException> Create(
        Guid tenantId,
        DateOnly date,
        ExceptionName name,
        DailyHours hours,
        DateOnly today,
        DateTime utcNow)
    {
        if (date < today)
        {
            return ScheduleExceptionErrors.DateInPast;
        }

        return new ScheduleException(Guid.NewGuid(), tenantId, date, name, hours, utcNow);
    }

    /// <summary>A past exception may be edited in place, but not moved to another past date.</summary>
    public Result Update(DateOnly date, ExceptionName name, DailyHours hours, DateOnly today, DateTime utcNow)
    {
        if (date != Date && date < today)
        {
            return ScheduleExceptionErrors.DateInPast;
        }

        Date = date;
        Name = name;
        Hours = hours;
        UpdatedOnUtc = utcNow;
        return Result.Success();
    }
}
