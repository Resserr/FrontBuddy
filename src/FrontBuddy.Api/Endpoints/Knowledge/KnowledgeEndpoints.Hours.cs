using FrontBuddy.Application.Knowledge;
using FrontBuddy.Application.Knowledge.GetOpeningHours;
using FrontBuddy.Application.Knowledge.UpdateWeeklySchedule;
using MediatR;

namespace FrontBuddy.Api.Endpoints.Knowledge;

internal static partial class KnowledgeEndpoints
{
    static partial void MapHours(RouteGroupBuilder group)
    {
        group.MapGet("/hours", async (ISender sender, CancellationToken cancellationToken) =>
            {
                var result = await sender.Send(new GetOpeningHoursQuery(), cancellationToken);

                return result.IsSuccess ? Results.Ok(result.Value) : result.ToProblem();
            })
            .WithName("GetOpeningHours")
            .WithSummary("Returns the selected clinic's time zone, weekly schedule and date exceptions.");

        group.MapPut("/hours/weekly", async (UpdateWeeklyRequest request, ISender sender, CancellationToken cancellationToken) =>
            {
                var result = await sender.Send(new UpdateWeeklyScheduleCommand(request.Days, request.Version), cancellationToken);

                return result.IsSuccess ? Results.Ok(result.Value) : result.ToProblem();
            })
            .WithName("UpdateWeeklySchedule")
            .WithSummary("Replaces the selected clinic's weekly schedule (seven days).");

        MapExceptions(group);
    }

    static partial void MapExceptions(RouteGroupBuilder group);

    /// <summary>No tenant field: the clinic comes from X-Clinic-Id only.</summary>
    internal sealed record UpdateWeeklyRequest(IReadOnlyList<DayInput>? Days, string? Version);
}
