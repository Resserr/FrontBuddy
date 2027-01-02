using FrontBuddy.Api.Endpoints;
using FrontBuddy.Application.Abstractions.Tenancy;
using FrontBuddy.Domain.TenantMemberships;

namespace FrontBuddy.Api.Tenancy;

/// <summary>
/// Rejects the request with 403 <c>Membership.PermissionDenied</c> when the role resolved by
/// <see cref="TenantContextMiddleware"/> lacks <paramref name="permission"/>. Runs before the handler.
/// </summary>
internal sealed class ClinicPermissionFilter(ClinicPermission permission) : IEndpointFilter
{
    public ClinicPermission Permission => permission;

    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var tenant = context.HttpContext.RequestServices.GetRequiredService<ITenantContext>();

        if (!ClinicPermissions.IsAllowed(permission, tenant.Role))
        {
            return MembershipErrors.PermissionDenied.ToProblem();
        }

        return await next(context);
    }
}
