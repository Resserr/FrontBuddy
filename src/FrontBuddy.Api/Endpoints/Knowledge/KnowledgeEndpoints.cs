using FrontBuddy.Api.Tenancy;
using FrontBuddy.Domain.TenantMemberships;

namespace FrontBuddy.Api.Endpoints.Knowledge;

/// <summary>
/// Clinic knowledge (profile, opening hours). Owner and Administrator only; the clinic comes from X-Clinic-Id.
/// </summary>
internal static partial class KnowledgeEndpoints
{
    internal static IEndpointRouteBuilder MapKnowledgeEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var knowledge = endpoints.MapGroup("/api/v1/knowledge")
            .RequireClinicPermission(ClinicPermission.ManageKnowledge)
            .WithTags("Knowledge");

        MapProfile(knowledge);
        MapHours(knowledge);

        return endpoints;
    }

    static partial void MapProfile(RouteGroupBuilder group);

    static partial void MapHours(RouteGroupBuilder group);
}
