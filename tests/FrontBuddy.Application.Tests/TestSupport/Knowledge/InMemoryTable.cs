using FrontBuddy.Application.Abstractions.Data;

namespace FrontBuddy.TestSupport.Knowledge;

/// <summary>
/// One table of committed rows with a version per row, like SQL Server <c>rowversion</c>. Reads return copies,
/// so unsaved or rejected edits never reach the committed rows.
/// </summary>
internal sealed class InMemoryTable<T>(Func<T, object> keyOf, Func<T, Guid> tenantOf, Func<T, T> copy, Func<T, T, bool>? sameUniqueKey = null)
    where T : class
{
    private readonly Dictionary<object, (T Entity, int Version)> _rows = [];

    public T? Committed(object key) => _rows.TryGetValue(key, out var row) ? row.Entity : null;

    public IEnumerable<T> CommittedFor(Guid tenantId) => _rows.Values.Select(row => row.Entity).Where(entity => tenantOf(entity) == tenantId);

    public string? Version(object key) => _rows.TryGetValue(key, out var row) ? $"v{row.Version}" : null;

    public T? Read(object key, Guid tenantId) =>
        _rows.TryGetValue(key, out var row) && tenantOf(row.Entity) == tenantId ? copy(row.Entity) : null;

    public IEnumerable<T> ReadAll(Guid tenantId) => CommittedFor(tenantId).Select(copy).ToList();

    public void Seed(T entity) => _rows[keyOf(entity)] = (copy(entity), 1);

    /// <summary>Another editor saved this row: its version moves on.</summary>
    public void Bump(object key) => _rows[key] = (_rows[key].Entity, _rows[key].Version + 1);

    public void Check(TableChanges<T> changes)
    {
        foreach (var (key, expected) in changes.Expected)
        {
            if (Version(key) != expected)
            {
                throw new ConcurrencyConflictException("Simulated concurrency conflict.", new InvalidOperationException());
            }
        }

        var removed = changes.Removed.Select(keyOf).ToHashSet();
        var remaining = _rows.Values.Select(row => row.Entity).Where(entity => !removed.Contains(keyOf(entity))).ToList();
        foreach (var added in changes.Added)
        {
            if (_rows.ContainsKey(keyOf(added)) || Violates(added, remaining))
            {
                throw new UniqueConstraintException("Simulated unique violation.", new InvalidOperationException());
            }
        }

        foreach (var updated in changes.Updated)
        {
            if (Violates(updated, remaining.Where(entity => !keyOf(entity).Equals(keyOf(updated)))))
            {
                throw new UniqueConstraintException("Simulated unique violation.", new InvalidOperationException());
            }
        }
    }

    public void Apply(TableChanges<T> changes)
    {
        foreach (var entity in changes.Removed)
        {
            _rows.Remove(keyOf(entity));
        }

        foreach (var entity in changes.Added.Concat(changes.Updated))
        {
            var key = keyOf(entity);
            _rows[key] = (copy(entity), _rows.TryGetValue(key, out var row) ? row.Version + 1 : 1);
        }
    }

    private bool Violates(T entity, IEnumerable<T> others) =>
        sameUniqueKey is not null && others.Any(other => tenantOf(other) == tenantOf(entity) && sameUniqueKey(other, entity));
}

/// <summary>What one request changed in one table.</summary>
internal sealed class TableChanges<T>
    where T : class
{
    public List<T> Added { get; } = [];

    public List<T> Updated { get; } = [];

    public List<T> Removed { get; } = [];

    public Dictionary<object, string> Expected { get; } = [];

    public IEnumerable<T> Saved => Added.Concat(Updated);

    public bool IsEmpty => Added.Count == 0 && Updated.Count == 0 && Removed.Count == 0;

    public void Clear()
    {
        Added.Clear();
        Updated.Clear();
        Removed.Clear();
        Expected.Clear();
    }
}
