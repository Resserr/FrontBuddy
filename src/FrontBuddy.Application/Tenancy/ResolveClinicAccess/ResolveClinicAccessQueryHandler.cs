using FrontBuddy.Application.Abstractions.Data;
using FrontBuddy.Application.Abstractions.Messaging;
using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.TenantMemberships;
using FrontBuddy.Domain.Tenants;
using Microsoft.Extensions.Logging;

namespace FrontBuddy.Application.Tenancy.ResolveClinicAccess;

internal sealed class ResolveClinicAccessQueryHandler(
    IUserMembershipReader membershipReader,
    ILogger<ResolveClinicAccessQueryHandler> logger)
    : IQueryHandler<ResolveClinicAccessQuery, ClinicAccessResponse>
{
    public async Task<Result<ClinicAccessResponse>> Handle(ResolveClinicAccessQuery request, CancellationToken cancellationToken)
    {
        var membership = await membershipReader.GetForUserAndTenantAsync(request.UserId, request.TenantId, cancellationToken);

        // Every rejection returns the same error so callers can't tell the reasons apart (FR-015b).
        if (membership is null)
        {
            return Reject(request, "NoMembership");
        }

        if (membership.MembershipStatus != MembershipStatus.Active)
        {
            return Reject(request, "MembershipNotActive");
        }

        if (!MembershipAccess.IsAccessible(membership.MembershipStatus, membership.TenantStatus))
        {
            return Reject(request, "ClinicNotAccessible");
        }

        return new ClinicAccessResponse(membership.TenantId, membership.Role);
    }

    private Error Reject(ResolveClinicAccessQuery request, string reason)
    {
        logger.LogInformation(
            "Clinic access rejected for user {UserId} and tenant {TenantId}: {Reason}",
            request.UserId,
            request.TenantId,
            reason);

        return TenantErrors.ClinicNotAccessible;
    }
}
