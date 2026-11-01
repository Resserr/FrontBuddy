using FrontBuddy.Domain.Users;
using Microsoft.EntityFrameworkCore;

namespace FrontBuddy.Infrastructure.Persistence.Repositories;

internal sealed class UserRepository(FrontBuddyDbContext context) : IUserRepository
{
    public Task<User?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
        context.Users.SingleOrDefaultAsync(user => user.Id == id, cancellationToken);

    public Task<User?> GetByExternalIdentityAsync(ExternalIdentity externalIdentity, CancellationToken cancellationToken = default) =>
        context.Users.SingleOrDefaultAsync(
            user => user.ExternalIdentity.Issuer == externalIdentity.Issuer
                && user.ExternalIdentity.UserId == externalIdentity.UserId,
            cancellationToken);

    public Task<bool> EmailExistsAsync(EmailAddress email, CancellationToken cancellationToken = default) =>
        context.Users.AnyAsync(user => user.Email == email, cancellationToken);

    public void Add(User user) => context.Users.Add(user);
}
