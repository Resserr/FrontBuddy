using FrontBuddy.Application.Knowledge;
using FrontBuddy.Application.Knowledge.CreateScheduleException;
using FrontBuddy.Application.Knowledge.DeleteScheduleException;
using FrontBuddy.Application.Knowledge.UpdateScheduleException;
using MediatR;

namespace FrontBuddy.Api.Endpoints.Knowledge;

internal static partial class KnowledgeEndpoints
{
    static partial void MapExceptions(RouteGroupBuilder group)
    {
        group.MapPost("/hours/exceptions", async (ScheduleExceptionRequest request, ISender sender, CancellationToken cancellationToken) =>
            {
                var result = await sender.Send(
                    new CreateScheduleExceptionCommand(request.Date, request.Name, request.Closed, request.Intervals),
                    cancellationToken);

                return result.IsSuccess
                    ? Results.Created($"/api/v1/knowledge/hours/exceptions/{result.Value.Id}", result.Value)
                    : result.ToProblem();
            })
            .WithName("CreateScheduleException")
            .WithSummary("Adds a date exception (closed or different hours) to the selected clinic.");

        group.MapPut("/hours/exceptions/{id:guid}", async (Guid id, ScheduleExceptionRequest request, ISender sender, CancellationToken cancellationToken) =>
            {
                var result = await sender.Send(
                    new UpdateScheduleExceptionCommand(id, request.Date, request.Name, request.Closed, request.Intervals, request.Version),
                    cancellationToken);

                return result.IsSuccess ? Results.Ok(result.Value) : result.ToProblem();
            })
            .WithName("UpdateScheduleException")
            .WithSummary("Edits a date exception of the selected clinic.");

        group.MapDelete("/hours/exceptions/{id:guid}", async (Guid id, string? version, ISender sender, CancellationToken cancellationToken) =>
            {
                var result = await sender.Send(new DeleteScheduleExceptionCommand(id, version), cancellationToken);

                return result.IsSuccess ? Results.NoContent() : result.ToProblem();
            })
            .WithName("DeleteScheduleException")
            .WithSummary("Deletes a date exception of the selected clinic. The query carries only the version.");
    }

    
}
