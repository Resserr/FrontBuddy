using FrontBuddy.Application.Abstractions.Messaging;
using FrontBuddy.Application.Knowledge.GetOpeningHours;

namespace FrontBuddy.Application.Knowledge.UpdateWeeklySchedule;

/// <summary>
/// Replaces the selected clinic's whole weekly schedule (seven days). <see cref="Version"/> is the loaded
/// version, or null when the schedule was never saved.
/// </summary>
public sealed record UpdateWeeklyScheduleCommand(IReadOnlyList<DayInput>? Days, string? Version)
    : ICommand<WeeklyScheduleResponse>;
