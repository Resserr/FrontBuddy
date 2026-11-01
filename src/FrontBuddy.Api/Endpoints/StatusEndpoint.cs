namespace FrontBuddy.Api.Endpoints;

internal static class StatusEndpoint
{
    internal static IEndpointRouteBuilder MapStatusEndpoint(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapGet("/api/v1/status", async (CancellationToken token) =>
            {
                try
                {
                    var tokenSource = new CancellationTokenSource(TimeSpan.FromSeconds(2));
                    Console.WriteLine("Start");
                    await Task.Delay(10000, tokenSource.Token);
                    Console.WriteLine("End");
                    return TypedResults.Ok(new StatusResponse("FrontBuddy.Api", "ok"));
                }
                catch (System.Exception)
                {
                    Console.WriteLine("Error");
                    throw;
                }
            }
        )
            .AllowAnonymous()
            .WithName("GetApiStatus")
            .WithSummary("Reports whether the API is running.");

        return endpoints;
    }
}

internal sealed record StatusResponse(string Service, string Status);
