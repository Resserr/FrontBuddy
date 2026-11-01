namespace FrontBuddy.Application.Abstractions.Data;

/// <summary>
/// Reads the signed-in user's own memberships across clinics (Constitution I, exception (a)).
/// Returns raw rows; callers apply <c>MembershipAccess</c>.
/// </summary>
public interface IUserMembershipReader
{
    Task<IReadOnlyList<MembershipView>> GetForUserAsync(Guid userId, CancellationToken cancellationToken = default);

    Task<MembershipView?> GetForUserAndTenantAsync(Guid userId, Guid tenantId, CancellationToken cancellationToken = default);
}
