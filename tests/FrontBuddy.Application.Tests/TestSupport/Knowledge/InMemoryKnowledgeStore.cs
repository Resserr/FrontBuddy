using FrontBuddy.Domain.ClinicProfiles;
using FrontBuddy.Domain.OpeningHours;
using FrontBuddy.Domain.Tenants;

namespace FrontBuddy.TestSupport.Knowledge;

/// <summary>
/// Committed clinic knowledge, like database rows (see <see cref="InMemoryTable{T}"/>). Shared by the
/// Application and Api test projects.
/// </summary>
internal sealed class InMemoryKnowledgeStore
{
    public List<Tenant> Tenants { get; } = [];

    public InMemoryTable<ClinicProfile> Profiles { get; } = new(p => p.TenantId, p => p.TenantId, KnowledgeCopies.Copy);

    public InMemoryTable<WeeklySchedule> WeeklySchedules { get; } = new(s => s.TenantId, s => s.TenantId, KnowledgeCopies.Copy);

    /// <summary>Unique per clinic and date, like <c>IX_ClinicScheduleExceptions_TenantId_Date</c>.</summary>
    public InMemoryTable<ScheduleException> Exceptions { get; } =
        new(e => e.Id, e => e.TenantId, KnowledgeCopies.Copy, (left, right) => left.Date == right.Date);

    /// <summary>Commits that changed knowledge data (empty unit-of-work saves, e.g. sign-in, don't count).</summary>
    public int SaveCount { get; private set; }

    /// <summary>Runs once just before the next commit, e.g. to simulate another editor saving first.</summary>
    public Action? BeforeNextCommit { get; set; }

    public Tenant AddTenant(Guid id, string name = "Clinic")
    {
        var tenant = Tenant.Create(id, Name.Create(name).Value, ClinicTimeZone.Default, new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc));
        Tenants.Add(tenant);
        return tenant;
    }

    public ClinicProfile? Profile(Guid tenantId) => Profiles.Committed(tenantId);

    public void SeedProfile(ClinicProfile profile) => Profiles.Seed(profile);

    public void SimulateConcurrentProfileEdit(Guid tenantId) => Profiles.Bump(tenantId);

    public WeeklySchedule? Weekly(Guid tenantId) => WeeklySchedules.Committed(tenantId);

    public IReadOnlyList<ScheduleException> ExceptionsOf(Guid tenantId) =>
        Exceptions.CommittedFor(tenantId).OrderBy(exception => exception.Date).ToList();

    internal void Commit(KnowledgeChanges changes)
    {
        if (BeforeNextCommit is { } before)
        {
            BeforeNextCommit = null;
            before();
        }

        Profiles.Check(changes.Profiles);
        WeeklySchedules.Check(changes.WeeklySchedules);
        Exceptions.Check(changes.Exceptions);

        if (changes.IsEmpty)
        {
            return;
        }

        Profiles.Apply(changes.Profiles);
        WeeklySchedules.Apply(changes.WeeklySchedules);
        Exceptions.Apply(changes.Exceptions);

        SaveCount++;
    }
}

/// <summary>What one request changed, applied together by <see cref="InMemoryKnowledgeStore.Commit"/>.</summary>
internal sealed class KnowledgeChanges
{
    public TableChanges<ClinicProfile> Profiles { get; } = new();

    public TableChanges<WeeklySchedule> WeeklySchedules { get; } = new();

    public TableChanges<ScheduleException> Exceptions { get; } = new();

    public bool IsEmpty => Profiles.IsEmpty && WeeklySchedules.IsEmpty && Exceptions.IsEmpty;

    public void Clear()
    {
        Profiles.Clear();
        WeeklySchedules.Clear();
        Exceptions.Clear();
    }
}

internal static class KnowledgeCopies
{
    private static readonly System.Reflection.MethodInfo MemberwiseCloneMethod =
        typeof(object).GetMethod("MemberwiseClone", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic)!;

    /// <summary>
    /// A separate instance with the same state, like a fresh load from the database. Shallow is enough: value
    /// objects are immutable and entities replace (never mutate) their collections.
    /// </summary>
    public static T Copy<T>(T entity)
        where T : class => (T)MemberwiseCloneMethod.Invoke(entity, null)!;
}
