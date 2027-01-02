using System.Text.Json;
using FrontBuddy.Domain.OpeningHours;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace FrontBuddy.Infrastructure.Persistence.Configurations;

/// <summary>
/// Opening hours stored as JSON columns (research R3, value-converter variant): small, always read and
/// written whole, never queried inside.
/// <c>[{"day":"monday","closed":false,"intervals":[{"start":"09:00","end":"20:00"}]}]</c>
/// </summary>
internal static class OpeningHoursJson
{
    private static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web);

    public static readonly ValueConverter<IReadOnlyList<DaySchedule>, string> DaysConverter = new(
        days => Serialize(days),
        json => DeserializeDays(json));

    public static readonly ValueComparer<IReadOnlyList<DaySchedule>> DaysComparer = new(
        (left, right) => Serialize(left!) == Serialize(right!),
        days => Serialize(days).GetHashCode(StringComparison.Ordinal),
        days => DeserializeDays(Serialize(days)));

    public static readonly ValueConverter<DailyHours, string> HoursConverter = new(
        hours => JsonSerializer.Serialize(ToJson(hours), Options),
        json => FromJson(JsonSerializer.Deserialize<HoursJson>(json, Options)!));

    public static readonly ValueComparer<DailyHours> HoursComparer = new(
        (left, right) => Equals(left, right),
        hours => hours.GetHashCode(),
        hours => hours);

    private static string Serialize(IReadOnlyList<DaySchedule> days) =>
        JsonSerializer.Serialize(
            days.Select(day => new DayJson(day.Day.ToString().ToLowerInvariant(), day.Hours.IsClosed, ToJson(day.Hours).Intervals)),
            Options);

    private static IReadOnlyList<DaySchedule> DeserializeDays(string json) =>
        JsonSerializer.Deserialize<List<DayJson>>(json, Options)!
            .Select(day => new DaySchedule(
                Enum.Parse<DayOfWeek>(day.Day, ignoreCase: true),
                FromJson(new HoursJson(day.Closed, day.Intervals))))
            .ToList();

    private static HoursJson ToJson(DailyHours hours) =>
        new(hours.IsClosed, hours.Intervals.Select(interval => new IntervalJson(interval.Start, interval.End)).ToList());

    /// <summary>Stored values were validated when saved; a failure here means corrupt data, so it throws.</summary>
    private static DailyHours FromJson(HoursJson hours) =>
        DailyHours.Create(hours.Closed, hours.Intervals.Select(interval => ((string?)interval.Start, (string?)interval.End)).ToList()).Value;

    private sealed record IntervalJson(string Start, string End);

    private sealed record HoursJson(bool Closed, List<IntervalJson> Intervals);

    private sealed record DayJson(string Day, bool Closed, List<IntervalJson> Intervals);
}
