using FrontBuddy.Application.Knowledge;
using FrontBuddy.Application.Knowledge.GetOpeningHours;
using FrontBuddy.Application.Knowledge.UpdateWeeklySchedule;
using FrontBuddy.Application.Tests.TestSupport;
using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.Knowledge;
using MediatR;

namespace FrontBuddy.Application.Tests.Knowledge;

public sealed class WeeklyScheduleHandlerTests
{
    private static readonly string[] DayNames = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

    private readonly TestApplication _app = new();
    private readonly ISender _sender;

    public WeeklyScheduleHandlerTests()
    {
        _app.Knowledge.AddTenant(_app.Tenant.TenantId, "Dev Clinic Ternopil");
        _sender = _app.CreateSender();
    }

    private static List<DayInput> TypicalWeek() => DayNames
        .Select(day => day is "saturday" or "sunday"
            ? new DayInput(day, true, [])
            : new DayInput(day, false, [new IntervalInput("09:00", "18:00")]))
        .ToList();

    private Task<Result<WeeklyScheduleResponse>> SaveAsync(IReadOnlyList<DayInput> days, string? version) =>
        _sender.Send(new UpdateWeeklyScheduleCommand(days, version), TestContext.Current.CancellationToken);

    [Fact]
    public async Task Hours_that_were_never_set_have_no_weekly_schedule_but_a_time_zone()
    {
        var result = await _sender.Send(new GetOpeningHoursQuery(), TestContext.Current.CancellationToken);

        Assert.Equal("Europe/Kyiv", result.Value.TimeZone);
        Assert.Null(result.Value.Weekly);
        Assert.Empty(result.Value.Exceptions);
    }

    [Fact]
    public async Task First_save_creates_the_schedule_monday_first()
    {
        var days = TypicalWeek();
        days.Reverse();

        var result = await SaveAsync(days, version: null);

        Assert.True(result.IsSuccess);
        Assert.Equal(DayNames, result.Value.Days.Select(day => day.Day));
        Assert.Equal([new IntervalResponse("09:00", "18:00")], result.Value.Days[0].Intervals);
        Assert.True(result.Value.Days[6].Closed);
        Assert.NotNull(result.Value.Version);
        Assert.NotNull(_app.Knowledge.Weekly(_app.Tenant.TenantId));
    }

    [Fact]
    public async Task Update_with_the_loaded_version_replaces_the_days()
    {
        var created = await SaveAsync(TypicalWeek(), null);
        var days = TypicalWeek();
        days[2] = new DayInput("wednesday", false, [new IntervalInput("14:00", "20:00"), new IntervalInput("09:00", "13:00")]);

        var updated = await SaveAsync(days, created.Value.Version);

        Assert.True(updated.IsSuccess);
        Assert.Equal(
            [new IntervalResponse("09:00", "13:00"), new IntervalResponse("14:00", "20:00")],
            updated.Value.Days[2].Intervals);
        Assert.NotEqual(created.Value.Version, updated.Value.Version);
    }

    [Fact]
    public async Task Stale_version_is_a_conflict()
    {
        var created = await SaveAsync(TypicalWeek(), null);
        await SaveAsync(TypicalWeek(), created.Value.Version);

        var stale = await SaveAsync(TypicalWeek(), created.Value.Version);

        Assert.Equal(KnowledgeErrors.VersionConflict, stale.Error);
    }

    [Fact]
    public async Task Saving_with_a_version_when_none_exists_is_a_conflict()
    {
        Assert.Equal(KnowledgeErrors.VersionConflict, (await SaveAsync(TypicalWeek(), "v1")).Error);
    }

    [Fact]
    public async Task Overlaps_are_reported_on_the_day_and_interval()
    {
        var days = TypicalWeek();
        days[0] = new DayInput("monday", false, [new IntervalInput("09:00", "14:00"), new IntervalInput("13:00", "20:00")]);
        days[4] = new DayInput("friday", false, []);

        var result = await SaveAsync(days, null);

        var error = Assert.IsType<ValidationError>(result.Error);
        Assert.Equal(
            [new FieldError("days[0].intervals[1]", "Hours.Overlap"), new FieldError("days[4]", "Hours.OpenDayEmpty")],
            error.Errors);
        Assert.Null(_app.Knowledge.Weekly(_app.Tenant.TenantId));
    }

    [Fact]
    public async Task Six_days_or_a_duplicate_day_is_incomplete()
    {
        var six = TypicalWeek().Take(6).ToList();
        var duplicate = TypicalWeek();
        duplicate[6] = duplicate[0];

        Assert.Equal([new FieldError("days", "Hours.DaysIncomplete")], Assert.IsType<ValidationError>((await SaveAsync(six, null)).Error).Errors);
        Assert.Equal([new FieldError("days", "Hours.DaysIncomplete")], Assert.IsType<ValidationError>((await SaveAsync(duplicate, null)).Error).Errors);
    }

    [Fact]
    public async Task The_saved_schedule_is_returned_by_the_hours_query()
    {
        var saved = await SaveAsync(TypicalWeek(), null);

        var hours = await _sender.Send(new GetOpeningHoursQuery(), TestContext.Current.CancellationToken);

        Assert.Equal(saved.Value.Version, hours.Value.Weekly!.Version);
        Assert.Equal(7, hours.Value.Weekly.Days.Count);
    }
}
