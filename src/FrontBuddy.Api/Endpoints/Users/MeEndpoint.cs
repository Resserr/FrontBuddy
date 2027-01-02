using FrontBuddy.Application.Users.GetCurrentUser;
using MediatR;

namespace FrontBuddy.Api.Endpoints.Users;

internal static class MeEndpoint
{
    internal static IEndpointRouteBuilder MapMeEndpoint(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapGet("/api/v1/me", async (ISender sender, CancellationToken cancellationToken) =>
            {
                var result = await sender.Send(new GetCurrentUserQuery(), cancellationToken);

                return result.IsSuccess ? Results.Ok(result.Value) : result.ToProblem();
            })
            .WithName("GetCurrentUser")
            .WithSummary("Returns the signed-in user and the clinics they can work in.");

        return endpoints;
    }
}
