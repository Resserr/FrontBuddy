using FrontBuddy.Application.Abstractions.Data;
using FrontBuddy.Application.Abstractions.Tenancy;
using FrontBuddy.Domain.ClinicProfiles;
using FrontBuddy.Domain.OpeningHours;
using FrontBuddy.Domain.Tenants;

namespace FrontBuddy.TestSupport.Knowledge;

/// <summary>
/// The repositories and unit of work of one request over <see cref="InMemoryKnowledgeStore"/>, scoped to the
/// tenant in <see cref="ITenantContext"/> like the real repositories.
/// </summary>
internal sealed class KnowledgeSession(InMemoryKnowledgeStore store, ITenantContext tenantContext)
    : ITenantRepository, IClinicProfileRepository, IWeeklyScheduleRepository, IScheduleExceptionRepository, IUnitOfWork
{
    private readonly KnowledgeChanges _changes = new();
    private readonly Dictionary<object, string> _loadedVersions = new(ReferenceEqualityComparer.Instance);

    private Guid TenantId => tenantContext.TenantId;

    public Task<Tenant?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
        Task.FromResult(store.Tenants.SingleOrDefault(tenant => tenant.Id == id));

    Task<ClinicProfile?> IClinicProfileRepository.GetAsync(CancellationToken cancellationToken) =>
        Task.FromResult(Track(store.Profiles.Read(TenantId, TenantId), store.Profiles.Version(TenantId)));

    void IClinicProfileRepository.Add(ClinicProfile profile)
    {
        EnsureCurrentTenant(profile.TenantId);
        _changes.Profiles.Added.Add(profile);
    }

    string? IClinicProfileRepository.GetVersion(ClinicProfile profile) => VersionOf(profile);

    void IClinicProfileRepository.ExpectVersion(ClinicProfile profile, string version)
    {
        EnsureCurrentTenant(profile.TenantId);
        _changes.Profiles.Expected[profile.TenantId] = version;
        _changes.Profiles.Updated.Add(profile);
    }

    Task<WeeklySchedule?> IWeeklyScheduleRepository.GetAsync(CancellationToken cancellationToken) =>
        Task.FromResult(Track(store.WeeklySchedules.Read(TenantId, TenantId), store.WeeklySchedules.Version(TenantId)));

    void IWeeklyScheduleRepository.Add(WeeklySchedule schedule)
    {
        EnsureCurrentTenant(schedule.TenantId);
        _changes.WeeklySchedules.Added.Add(schedule);
    }

    string? IWeeklyScheduleRepository.GetVersion(WeeklySchedule schedule) => VersionOf(schedule);

    void IWeeklyScheduleRepository.ExpectVersion(WeeklySchedule schedule, string version)
    {
        EnsureCurrentTenant(schedule.TenantId);
        _changes.WeeklySchedules.Expected[schedule.TenantId] = version;
        _changes.WeeklySchedules.Updated.Add(schedule);
    }

    Task<IReadOnlyList<ScheduleException>> IScheduleExceptionRepository.ListFromAsync(DateOnly from, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<ScheduleException>>(store.Exceptions.ReadAll(TenantId)
            .Where(exception => exception.Date >= from)
            .OrderBy(exception => exception.Date)
            .Select(exception => Track(exception, store.Exceptions.Version(exception.Id))!)
            .ToList());

    Task<ScheduleException?> IScheduleExceptionRepository.GetAsync(Guid id, CancellationToken cancellationToken) =>
        Task.FromResult(Track(store.Exceptions.Read(id, TenantId), store.Exceptions.Version(id)));

    Task<bool> IScheduleExceptionRepository.ExistsOnDateAsync(DateOnly date, Guid? exceptId, CancellationToken cancellationToken) =>
        Task.FromResult(store.Exceptions.CommittedFor(TenantId).Any(exception => exception.Date == date && exception.Id != exceptId));

    void IScheduleExceptionRepository.Add(ScheduleException exception)
    {
        EnsureCurrentTenant(exception.TenantId);
        _changes.Exceptions.Added.Add(exception);
    }

    void IScheduleExceptionRepository.Remove(ScheduleException exception)
    {
        EnsureCurrentTenant(exception.TenantId);
        _changes.Exceptions.Updated.Remove(exception);
        _changes.Exceptions.Removed.Add(exception);
    }

    string? IScheduleExceptionRepository.GetVersion(ScheduleException exception) => VersionOf(exception);

    void IScheduleExceptionRepository.ExpectVersion(ScheduleException exception, string version)
    {
        EnsureCurrentTenant(exception.TenantId);
        _changes.Exceptions.Expected[exception.Id] = version;
        _changes.Exceptions.Updated.Add(exception);
    }

    public Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        var profiles = _changes.Profiles.Saved.ToList();
        var schedules = _changes.WeeklySchedules.Saved.ToList();
        var exceptions = _changes.Exceptions.Saved.ToList();
        try
        {
            store.Commit(_changes);
        }
        finally
        {
            _changes.Clear();
            _loadedVersions.Clear();
        }

        // Like EF after SaveChanges: saved entities carry their new row version.
        foreach (var profile in profiles)
        {
            Track(profile, store.Profiles.Version(profile.TenantId));
        }

        foreach (var schedule in schedules)
        {
            Track(schedule, store.WeeklySchedules.Version(schedule.TenantId));
        }

        foreach (var exception in exceptions)
        {
            Track(exception, store.Exceptions.Version(exception.Id));
        }

        return Task.FromResult(1);
    }

    private T? Track<T>(T? entity, string? version)
        where T : class
    {
        if (entity is not null && version is not null)
        {
            _loadedVersions[entity] = version;
        }

        return entity;
    }

    private string? VersionOf(object entity) => _loadedVersions.TryGetValue(entity, out var version) ? version : null;

    private void EnsureCurrentTenant(Guid tenantId)
    {
        if (tenantId != TenantId)
        {
            throw new InvalidOperationException("A repository may only change the current tenant's data.");
        }
    }
}
