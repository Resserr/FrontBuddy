using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.OpeningHours;

namespace FrontBuddy.Application.Tests.Domain;

public sealed class OpeningHoursTests
{
    private static readonly DateTime Now = new(2026, 12, 26, 10, 0, 0, DateTimeKind.Utc);

    private static Result<DailyHours> Open(params (string, string)[] intervals) =>
        DailyHours.Create(false, intervals.Select(i => ((string?)i.Item1, (string?)i.Item2)).ToList());

    private static IReadOnlyList<FieldError> Errors(Result result) => Assert.IsType<ValidationError>(result.Error).Errors;

    [Fact]
    public void A_normal_interval_is_kept_in_minutes()
    {
        var interval = TimeInterval.Parse("09:00", "20:00").Value;

        Assert.Equal(540, interval.StartMinute);
        Assert.Equal(1200, interval.EndMinute);
        Assert.Equal("09:00", interval.Start);
        Assert.Equal("20:00", interval.End);
    }

    [Theory]
    [InlineData("13:00", "24:00")]
    [InlineData("13:00", "00:00")]
    public void Midnight_is_a_valid_end(string start, string end)
    {
        var interval = TimeInterval.Parse(start, end).Value;

        Assert.Equal(TimeInterval.MinutesPerDay, interval.EndMinute);
        Assert.Equal("24:00", interval.End);
    }

    [Theory]
    [InlineData("09:03", "20:00")]
    [InlineData("24:00", "24:00")]
    [InlineData("9:00", "20:00")]
    [InlineData("09:60", "20:00")]
    [InlineData("25:00", "26:00")]
    [InlineData("", "20:00")]
    [InlineData(null, "20:00")]
    public void Malformed_or_off_step_times_are_invalid(string? start, string? end)
    {
        Assert.Equal(OpeningHoursErrors.InvalidTime, TimeInterval.Parse(start, end).Error);
    }

    [Fact]
    public void End_before_start_is_rejected()
    {
        Assert.Equal(OpeningHoursErrors.EndBeforeStart, TimeInterval.Parse("20:00", "09:00").Error);
        Assert.Equal(OpeningHoursErrors.EndBeforeStart, TimeInterval.Parse("09:00", "09:00").Error);
    }

    [Fact]
    public void Intervals_are_sorted_by_start()
    {
        var day = Open(("14:00", "20:00"), ("09:00", "13:00")).Value;

        Assert.Equal(["09:00", "14:00"], day.Intervals.Select(i => i.Start));
    }

    [Theory]
    [InlineData("09:00", "14:00", "13:00", "20:00")]
    [InlineData("09:00", "13:00", "13:00", "20:00")]
    public void Overlapping_or_touching_intervals_are_rejected_on_the_later_one(string s1, string e1, string s2, string e2)
    {
        var errors = Errors(Open((s1, e1), (s2, e2)));

        Assert.Equal([new FieldError("intervals[1]", "Hours.Overlap")], errors);
    }

    [Fact]
    public void More_than_four_intervals_is_too_many()
    {
        var errors = Errors(Open(("06:00", "07:00"), ("08:00", "09:00"), ("10:00", "11:00"), ("12:00", "13:00"), ("14:00", "15:00")));

        Assert.Equal([new FieldError(string.Empty, "Hours.TooMany")], errors);
    }

    [Fact]
    public void An_open_day_needs_an_interval()
    {
        Assert.Equal([new FieldError(string.Empty, "Hours.OpenDayEmpty")], Errors(Open()));
    }

    [Fact]
    public void A_closed_day_ignores_intervals()
    {
        var day = DailyHours.Create(true, [("09:00", "20:00")]).Value;

        Assert.True(day.IsClosed);
        Assert.Empty(day.Intervals);
    }

    [Fact]
    public void Each_invalid_interval_is_reported()
    {
        var errors = Errors(Open(("09:03", "10:00"), ("12:00", "11:00")));

        Assert.Equal(
            [new FieldError("intervals[0]", "Hours.InvalidTime"), new FieldError("intervals[1]", "Hours.EndBeforeStart")],
            errors);
    }

    [Fact]
    public void Weekly_schedule_is_stored_monday_first()
    {
        var days = WeeklySchedule.DayOrder.Reverse().Select(day => new DaySchedule(day, DailyHours.Closed)).ToList();

        var schedule = WeeklySchedule.Create(Guid.NewGuid(), days, Now).Value;

        Assert.Equal(WeeklySchedule.DayOrder, schedule.Days.Select(day => day.Day));
    }

    [Fact]
    public void Weekly_schedule_needs_all_seven_days_once()
    {
        var six = WeeklySchedule.DayOrder.Skip(1).Select(day => new DaySchedule(day, DailyHours.Closed)).ToList();
        var duplicate = six.Append(new DaySchedule(DayOfWeek.Tuesday, DailyHours.Closed)).ToList();

        Assert.Equal(OpeningHoursErrors.DaysIncomplete, WeeklySchedule.Create(Guid.NewGuid(), six, Now).Error);
        Assert.Equal(OpeningHoursErrors.DaysIncomplete, WeeklySchedule.Create(Guid.NewGuid(), duplicate, Now).Error);
    }

    [Fact]
    public void Replace_changes_the_days_and_update_time()
    {
        var closed = WeeklySchedule.DayOrder.Select(day => new DaySchedule(day, DailyHours.Closed)).ToList();
        var schedule = WeeklySchedule.Create(Guid.NewGuid(), closed, Now.AddDays(-1)).Value;
        var monday = Open(("09:00", "18:00")).Value;

        schedule.Replace(closed.Select(d => d.Day == DayOfWeek.Monday ? d with { Hours = monday } : d).ToList(), Now);

        Assert.Equal(monday, schedule.HoursOn(DayOfWeek.Monday));
        Assert.Equal(Now, schedule.UpdatedOnUtc);
    }
}
