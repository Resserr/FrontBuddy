using FrontBuddy.Application.Knowledge.GetProfile;
using FrontBuddy.Application.Knowledge.UpdateProfile;
using MediatR;

namespace FrontBuddy.Api.Endpoints.Knowledge;

internal static partial class KnowledgeEndpoints
{
    static partial void MapProfile(RouteGroupBuilder group)
    {
        group.MapGet("/profile", async (ISender sender, CancellationToken cancellationToken) =>
            {
                var result = await sender.Send(new GetProfileQuery(), cancellationToken);

                return result.IsSuccess ? Results.Ok(result.Value) : result.ToProblem();
            })
            .WithName("GetClinicProfile")
            .WithSummary("Returns the selected clinic's profile.");

        group.MapPut("/profile", async (UpdateProfileRequest request, ISender sender, CancellationToken cancellationToken) =>
            {
                var result = await sender.Send(
                    new UpdateProfileCommand(
                        request.ClinicName,
                        request.City,
                        request.Address,
                        request.MapLink,
                        request.ReceptionPhone,
                        request.SecondPhone,
                        request.EmergencyNumber,
                        request.UrgentMessage,
                        request.PrivacyNoticeLink,
                        request.Version),
                    cancellationToken);

                return result.IsSuccess ? Results.Ok(result.Value) : result.ToProblem();
            })
            .WithName("UpdateClinicProfile")
            .WithSummary("Saves the selected clinic's whole profile. Send the loaded version (null when never saved).");
    }

    /// <summary>No tenant field: the clinic comes from X-Clinic-Id only.</summary>
    internal sealed record UpdateProfileRequest(
        string? ClinicName,
        string? City,
        string? Address,
        string? MapLink,
        string? ReceptionPhone,
        string? SecondPhone,
        string? EmergencyNumber,
        string? UrgentMessage,
        string? PrivacyNoticeLink,
        string? Version);
}
