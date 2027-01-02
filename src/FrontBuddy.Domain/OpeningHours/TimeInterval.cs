using System.Globalization;
using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.OpeningHours;

/// <summary>
/// Opening time within one day, as minutes after midnight in the clinic's time zone. The end may be
/// 24:00 (1440); intervals never cross midnight. Times are in 5-minute steps.
/// </summary>
public sealed record TimeInterval
{
    public const int MinutesPerDay = 24 * 60;
    public const int Step = 5;

    private TimeInterval(int startMinute, int endMinute)
    {
        StartMinute = startMinute;
        EndMinute = endMinute;
    }

    public int StartMinute { get; }

    public int EndMinute { get; }

    public static Result<TimeInterval> Create(int startMinute, int endMinute)
    {
        if (startMinute < 0 || startMinute >= MinutesPerDay || endMinute <= 0 || endMinute > MinutesPerDay
            || startMinute % Step != 0 || endMinute % Step != 0)
        {
            return OpeningHoursErrors.InvalidTime;
        }

        if (endMinute <= startMinute)
        {
            return OpeningHoursErrors.EndBeforeStart;
        }

        return new TimeInterval(startMinute, endMinute);
    }

    /// <summary>
    /// Parses <c>HH:mm</c> times. <c>24:00</c> is allowed only as the end; an end of <c>00:00</c> also means
    /// midnight at the end of the day (spec edge cases).
    /// </summary>
    public static Result<TimeInterval> Parse(string? start, string? end)
    {
        var startMinute = ParseMinute(start);
        var endMinute = ParseMinute(end);

        if (startMinute is null or MinutesPerDay || endMinute is null)
        {
            return OpeningHoursErrors.InvalidTime;
        }

        return Create(startMinute.Value, endMinute == 0 ? MinutesPerDay : endMinute.Value);
    }

    public string Start => Format(StartMinute);

    public string End => Format(EndMinute);

    private static int? ParseMinute(string? value)
    {
        var text = value?.Trim();
        if (text is not { Length: 5 } || text[2] != ':'
            || !int.TryParse(text.AsSpan(0, 2), NumberStyles.None, CultureInfo.InvariantCulture, out var hours)
            || !int.TryParse(text.AsSpan(3, 2), NumberStyles.None, CultureInfo.InvariantCulture, out var minutes)
            || minutes > 59 || hours > 24 || (hours == 24 && minutes != 0))
        {
            return null;
        }

        return (hours * 60) + minutes;
    }

    private static string Format(int minute) =>
        string.Create(CultureInfo.InvariantCulture, $"{minute / 60:00}:{minute % 60:00}");
}
