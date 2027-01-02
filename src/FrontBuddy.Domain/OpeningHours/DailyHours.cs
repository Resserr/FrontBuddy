using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.OpeningHours;

/// <summary>
/// One day's opening: closed, or 1–4 intervals sorted by start with a gap between them.
/// Used by the weekly schedule and by date exceptions.
/// </summary>
public sealed record DailyHours
{
    public const int MaximumIntervals = 4;

    private DailyHours(bool isClosed, IReadOnlyList<TimeInterval> intervals)
    {
        IsClosed = isClosed;
        Intervals = intervals;
    }

    public static DailyHours Closed { get; } = new(true, []);

    public bool IsClosed { get; }

    public IReadOnlyList<TimeInterval> Intervals { get; }

    /// <summary>
    /// Builds a day from raw <c>HH:mm</c> pairs. A closed day ignores any intervals. On failure the error is a
    /// <see cref="ValidationError"/> whose fields are <c>intervals[j]</c> (index in the input) or empty for
    /// the whole day.
    /// </summary>
    public static Result<DailyHours> Create(bool isClosed, IReadOnlyList<(string? Start, string? End)> intervals)
    {
        if (isClosed)
        {
            return Closed;
        }

        var errors = new ValidationErrorBuilder();

        if (intervals.Count == 0)
        {
            errors.Add(string.Empty, OpeningHoursErrors.OpenDayEmpty);
            return errors.Build();
        }

        if (intervals.Count > MaximumIntervals)
        {
            errors.Add(string.Empty, OpeningHoursErrors.TooMany);
            return errors.Build();
        }

        var parsed = new List<(int Index, TimeInterval Interval)>();
        for (var index = 0; index < intervals.Count; index++)
        {
            var interval = errors.Collect($"intervals[{index}]", TimeInterval.Parse(intervals[index].Start, intervals[index].End));
            if (interval is not null)
            {
                parsed.Add((index, interval));
            }
        }

        var sorted = parsed.OrderBy(item => item.Interval.StartMinute).ToList();
        for (var i = 1; i < sorted.Count; i++)
        {
            if (sorted[i].Interval.StartMinute <= sorted[i - 1].Interval.EndMinute)
            {
                errors.Add($"intervals[{Math.Max(sorted[i].Index, sorted[i - 1].Index)}]", OpeningHoursErrors.Overlap);
            }
        }

        if (errors.HasErrors)
        {
            return errors.Build();
        }

        return new DailyHours(false, sorted.Select(item => item.Interval).ToList());
    }

    public bool Equals(DailyHours? other) =>
        other is not null && IsClosed == other.IsClosed && Intervals.SequenceEqual(other.Intervals);

    public override int GetHashCode() => HashCode.Combine(IsClosed, Intervals.Count);
}
