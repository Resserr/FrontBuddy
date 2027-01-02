using FrontBuddy.Application.Knowledge;

namespace FrontBuddy.Api.Endpoints.Knowledge;

/// <summary>No tenant field: the clinic comes from X-Clinic-Id only.</summary>
internal sealed record ScheduleExceptionRequest(
    string? Date,
    string? Name,
    bool Closed,
    IReadOnlyList<IntervalInput>? Intervals,
    string? Version);
