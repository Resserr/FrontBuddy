using FrontBuddy.Application.Abstractions.Messaging;
using FrontBuddy.Application.Knowledge.GetOpeningHours;

namespace FrontBuddy.Application.Knowledge.UpdateScheduleException;

/// <summary>Edits a date exception of the selected clinic; <see cref="Version"/> is the loaded version.</summary>
public sealed record UpdateScheduleExceptionCommand(
    Guid Id,
    string? Date,
    string? Name,
    bool Closed,
    IReadOnlyList<IntervalInput>? Intervals,
    string? Version) : ICommand<ScheduleExceptionResponse>;
