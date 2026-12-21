using FrontBuddy.Application.Abstractions.Data;
using FrontBuddy.Domain.Users;

namespace FrontBuddy.Application.Tests.TestSupport;

/// <summary>
/// Users plus a unit of work: added users become visible only after a save, like a real database.
/// </summary>
internal sealed class InMemoryUserStore : IUserRepository, IUnitOfWork
{
    private readonly List<User> _pending = [];
    private Action<InMemoryUserStore>? _failNextSave;
    private Action<InMemoryUserStore>? _beforeNextEmailCheck;

    public List<User> Users { get; } = [];

    public int SaveCount { get; private set; }

    /// <summary>
    /// Makes the next save throw <see cref="UniqueConstraintException"/> after running
    /// <paramref name="beforeFailing"/> (e.g. to simulate a concurrent insert).
    /// </summary>
    public void FailNextSaveWithUniqueViolation(Action<InMemoryUserStore> beforeFailing) => _failNextSave = beforeFailing;

    /// <summary>
    /// Runs <paramref name="action"/> just before the next email check (e.g. another request
    /// committing the same identity between this request's lookup and its email check).
    /// </summary>
    public void BeforeNextEmailCheck(Action<InMemoryUserStore> action) => _beforeNextEmailCheck = action;

    public Task<User?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
        Task.FromResult(Users.SingleOrDefault(user => user.Id == id));

    public Task<User?> GetByExternalIdentityAsync(ExternalIdentity externalIdentity, CancellationToken cancellationToken = default) =>
        Task.FromResult(Users.SingleOrDefault(user => user.ExternalIdentity == externalIdentity));

    public Task<bool> EmailExistsAsync(EmailAddress email, CancellationToken cancellationToken = default)
    {
        if (_beforeNextEmailCheck is { } action)
        {
            _beforeNextEmailCheck = null;
            action(this);
        }

        return Task.FromResult(Users.Any(user => user.Email == email));
    }

    public void Add(User user) => _pending.Add(user);

    public Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        if (_failNextSave is { } fail)
        {
            _failNextSave = null;
            _pending.Clear();
            fail(this);
            throw new UniqueConstraintException("Simulated unique violation.", new InvalidOperationException());
        }

        SaveCount++;
        var added = _pending.Count;
        Users.AddRange(_pending);
        _pending.Clear();
        return Task.FromResult(added);
    }
}
