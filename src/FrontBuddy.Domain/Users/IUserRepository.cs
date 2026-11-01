namespace FrontBuddy.Domain.Users;

public interface IUserRepository
{
    Task<User?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);

    Task<User?> GetByExternalIdentityAsync(ExternalIdentity externalIdentity, CancellationToken cancellationToken = default);

    Task<bool> EmailExistsAsync(EmailAddress email, CancellationToken cancellationToken = default);

    void Add(User user);
}
