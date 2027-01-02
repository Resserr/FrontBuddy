using FrontBuddy.Domain.TenantMemberships;

namespace FrontBuddy.Api.Tenancy;

internal static class RequireClinicPermissionExtensions
{
    /// <summary>
    /// Clinic-scoped and limited to roles that have <paramref name="permission"/> (one shared place, not handlers).
    /// The permission is also added as endpoint metadata so tests can prove every endpoint carries it.
    /// </summary>
    public static RouteGroupBuilder RequireClinicPermission(this RouteGroupBuilder builder, ClinicPermission permission)
    {
        builder.RequireClinic();
        builder.WithMetadata(new RequiredClinicPermission(permission));
        builder.AddEndpointFilter(new ClinicPermissionFilter(permission));
        return builder;
    }
}

internal sealed record RequiredClinicPermission(ClinicPermission Permission);
