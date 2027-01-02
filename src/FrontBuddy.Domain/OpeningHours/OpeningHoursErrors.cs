using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.OpeningHours;

public static class OpeningHoursErrors
{
    public static readonly Error InvalidTime = new(
        "Hours.InvalidTime",
        "Times are HH:mm between 00:00 and 24:00, in 5-minute steps.",
        ErrorType.Validation);

    public static readonly Error EndBeforeStart = new(
        "Hours.EndBeforeStart",
        "An interval must end after it starts.",
        ErrorType.Validation);

    public static readonly Error Overlap = new(
        "Hours.Overlap",
        "Intervals on the same day can't overlap or touch.",
        ErrorType.Validation);

    public static readonly Error TooMany = new(
        "Hours.TooMany",
        "A day can have at most 4 intervals.",
        ErrorType.Validation);

    public static readonly Error OpenDayEmpty = new(
        "Hours.OpenDayEmpty",
        "An open day needs at least one interval.",
        ErrorType.Validation);

    public static readonly Error DaysIncomplete = new(
        "Hours.DaysIncomplete",
        "The weekly schedule needs each of the seven days exactly once.",
        ErrorType.Validation);
}
