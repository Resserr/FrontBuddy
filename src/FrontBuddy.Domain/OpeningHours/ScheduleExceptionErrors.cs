using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.OpeningHours;

public static class ScheduleExceptionErrors
{
    public static readonly Error InvalidDate = new(
        "Exception.InvalidDate",
        "The date must be a calendar date (yyyy-MM-dd).",
        ErrorType.Validation);

    public static readonly Error DateInPast = new(
        "Exception.DateInPast",
        "A new exception can't be in the past.",
        ErrorType.Validation);

    public static readonly Error DuplicateDate = new(
        "ScheduleException.DuplicateDate",
        "There is already an exception on this date.",
        ErrorType.Conflict);

    public static readonly Error NotFound = new(
        "ScheduleException.NotFound",
        "The exception was not found in this clinic.",
        ErrorType.NotFound);
}
