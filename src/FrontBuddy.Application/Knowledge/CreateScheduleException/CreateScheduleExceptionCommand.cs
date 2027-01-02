using FrontBuddy.Application.Abstractions.Messaging;
using FrontBuddy.Application.Knowledge.GetOpeningHours;

namespace FrontBuddy.Application.Knowledge.CreateScheduleException;

/// <summary>Adds a date exception to the selected clinic. <see cref="Date"/> is <c>yyyy-MM-dd</c>.</summary>
public sealed record CreateScheduleExceptionCommand(
    string? Date,
    string? Name,
    bool Closed,
    IReadOnlyList<IntervalInput>? Intervals) : ICommand<ScheduleExceptionResponse>;
