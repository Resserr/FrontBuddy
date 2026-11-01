namespace FrontBuddy.Api.Tenancy;

internal static class RequireClinicExtensions
{
    /// <summary>
    /// Marks endpoints as clinic-scoped: <see cref="TenantContextMiddleware"/> verifies
    /// <c>X-Clinic-Id</c> against the caller's memberships before they run.
    /// </summary>
    public static TBuilder RequireClinic<TBuilder>(this TBuilder builder)
        where TBuilder : IEndpointConventionBuilder
    {
        builder.Add(endpoint => endpoint.Metadata.Add(RequireClinicMetadata.Instance));
        return builder;
    }
}
