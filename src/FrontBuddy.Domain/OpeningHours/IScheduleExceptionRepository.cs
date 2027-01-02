namespace FrontBuddy.Domain.OpeningHours;

/// <summary>The selected clinic's date exceptions. Implementations scope every call to the current tenant.</summary>
public interface IScheduleExceptionRepository
{
    /// <summary>Exceptions dated on or after <paramref name="from"/>, ordered by date.</summary>
    Task<IReadOnlyList<ScheduleException>> ListFromAsync(DateOnly from, CancellationToken cancellationToken = default);

    Task<ScheduleException?> GetAsync(Guid id, CancellationToken cancellationToken = default);

    Task<bool> ExistsOnDateAsync(DateOnly date, Guid? exceptId, CancellationToken cancellationToken = default);

    void Add(ScheduleException exception);

    void Remove(ScheduleException exception);

    string? GetVersion(ScheduleException exception);

    void ExpectVersion(ScheduleException exception, string version);
}
