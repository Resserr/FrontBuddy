using FrontBuddy.Application.Abstractions.Authentication;
using FrontBuddy.Application.Abstractions.Data;
using FrontBuddy.Application.Abstractions.Messaging;
using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.TenantMemberships;
using FrontBuddy.Domain.Users;

namespace FrontBuddy.Application.Users.GetCurrentUser;

internal sealed class GetCurrentUserQueryHandler(
    ICurrentUser currentUser,
    IUserRepository userRepository,
    IUserMembershipReader membershipReader)
    : IQueryHandler<GetCurrentUserQuery, CurrentUserResponse>
{
    public async Task<Result<CurrentUserResponse>> Handle(GetCurrentUserQuery request, CancellationToken cancellationToken)
    {
        var user = await userRepository.GetByIdAsync(currentUser.UserId, cancellationToken);
        if (user is null)
        {
            return UserErrors.NotFound;
        }

        var memberships = await membershipReader.GetForUserAsync(user.Id, cancellationToken);

        var accessible = memberships
            .Where(membership => MembershipAccess.IsAccessible(membership.MembershipStatus, membership.TenantStatus))
            .OrderBy(membership => membership.TenantName, StringComparer.OrdinalIgnoreCase)
            .Select(membership => new MembershipResponse(
                membership.TenantId,
                membership.TenantName,
                membership.Role.ToString()))
            .ToList();

        return new CurrentUserResponse(
            user.Id,
            user.Email.Value,
            user.DisplayName.Value,
            user.PlatformRole.ToString(),
            accessible);
    }
}
