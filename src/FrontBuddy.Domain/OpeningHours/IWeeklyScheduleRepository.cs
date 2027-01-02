namespace FrontBuddy.Domain.OpeningHours;

/// <summary>The selected clinic's weekly schedule. Implementations scope every call to the current tenant.</summary>
public interface IWeeklyScheduleRepository
{
    Task<WeeklySchedule?> GetAsync(CancellationToken cancellationToken = default);

    void Add(WeeklySchedule schedule);

    string? GetVersion(WeeklySchedule schedule);

    void ExpectVersion(WeeklySchedule schedule, string version);
}
