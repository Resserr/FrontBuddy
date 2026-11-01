using FrontBuddy.Application.Abstractions.Data;
using FrontBuddy.Domain.Users;

namespace FrontBuddy.Api.Tests.TestSupport;

internal sealed class InMemoryUserStore : IUserRepository, IUnitOfWork
{
    private readonly List<User> _pending = [];

    public List<User> Users { get; } = [];

    public Task<User?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
        Task.FromResult(Users.SingleOrDefault(user => user.Id == id));

    public Task<User?> GetByExternalIdentityAsync(ExternalIdentity externalIdentity, CancellationToken cancellationToken = default) =>
        Task.FromResult(Users.SingleOrDefault(user => user.ExternalIdentity == externalIdentity));

    public Task<bool> EmailExistsAsync(EmailAddress email, CancellationToken cancellationToken = default) =>
        Task.FromResult(Users.Any(user => user.Email == email));

    public void Add(User user) => _pending.Add(user);

    public Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        var added = _pending.Count;
        Users.AddRange(_pending);
        _pending.Clear();
        return Task.FromResult(added);
    }

    public User AddUser(string subject, string email, UserStatus status = UserStatus.Active)
    {
        var now = DateTime.UtcNow;
        var user = User.Create(
            ExternalIdentity.Create(TestAuthHandler.Issuer, subject).Value,
            EmailAddress.Create(email).Value,
            DisplayName.Create(subject).Value,
            now);

        if (status == UserStatus.Suspended)
        {
            user.Suspend(now);
        }
        else
        {
            user.Activate(now);
        }

        Users.Add(user);
        return user;
    }
}
