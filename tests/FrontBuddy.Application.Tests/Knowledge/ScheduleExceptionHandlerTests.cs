using FrontBuddy.Application.Knowledge;
using FrontBuddy.Application.Knowledge.CreateScheduleException;
using FrontBuddy.Application.Knowledge.DeleteScheduleException;
using FrontBuddy.Application.Knowledge.GetOpeningHours;
using FrontBuddy.Application.Knowledge.UpdateScheduleException;
using FrontBuddy.Application.Tests.TestSupport;
using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.Knowledge;
using FrontBuddy.Domain.OpeningHours;
using MediatR;

namespace FrontBuddy.Application.Tests.Knowledge;

public sealed class ScheduleExceptionHandlerTests
{
    private readonly TestApplication _app = new();
    private readonly ISender _sender;

    public ScheduleExceptionHandlerTests()
    {
        // 23:30 UTC on 25 October 2026 is already 26 October in Kyiv (UTC+2 after the clock change).
        _app.Time.SetUtcNow(new DateTimeOffset(2026, 10, 25, 23, 30, 0, TimeSpan.Zero));
        _app.Knowledge.AddTenant(_app.Tenant.TenantId, "Dev Clinic Ternopil");
        _sender = _app.CreateSender();
    }

    private Task<Result<ScheduleExceptionResponse>> CreateAsync(string date, bool closed = true, params IntervalInput[] intervals) =>
        _sender.Send(new CreateScheduleExceptionCommand(date, "Санітарний день", closed, intervals), TestContext.Current.CancellationToken);

    private static IReadOnlyList<FieldError> Errors(Result result) => Assert.IsType<ValidationError>(result.Error).Errors;

    [Fact]
    public async Task Creates_a_closed_exception_for_today_in_the_clinic_time_zone()
    {
        var result = await CreateAsync("2026-10-26");

        Assert.True(result.IsSuccess);
        Assert.Equal(new DateOnly(2026, 10, 26), result.Value.Date);
        Assert.True(result.Value.Closed);
        Assert.NotNull(result.Value.Version);
        Assert.Single(_app.Knowledge.ExceptionsOf(_app.Tenant.TenantId));
    }

    [Fact]
    public async Task Yesterday_in_the_clinic_time_zone_is_in_the_past()
    {
        var result = await CreateAsync("2026-10-25");

        Assert.Equal([new FieldError("date", "Exception.DateInPast")], Errors(result));
    }

    [Fact]
    public async Task Creates_an_exception_with_different_hours()
    {
        var result = await CreateAsync("2026-12-31", false, new IntervalInput("09:00", "14:00"));

        Assert.False(result.Value.Closed);
        Assert.Equal([new IntervalResponse("09:00", "14:00")], result.Value.Intervals);
    }

    [Fact]
    public async Task Invalid_fields_are_reported_together()
    {
        var result = await _sender.Send(
            new CreateScheduleExceptionCommand("31.12.2026", " ", false, [new IntervalInput("14:00", "09:00")]),
            TestContext.Current.CancellationToken);

        Assert.Equal(
            [
                new FieldError("date", "Exception.InvalidDate"),
                new FieldError("name", "Field.Required"),
                new FieldError("intervals[0]", "Hours.EndBeforeStart"),
            ],
            Errors(result));
    }

    [Fact]
    public async Task Open_day_without_intervals_is_reported_on_intervals()
    {
        var result = await CreateAsync("2026-12-31", closed: false);

        Assert.Equal([new FieldError("intervals", "Hours.OpenDayEmpty")], Errors(result));
    }

    [Fact]
    public async Task A_second_exception_on_the_same_date_is_a_duplicate()
    {
        await CreateAsync("2026-12-25");

        var result = await CreateAsync("2026-12-25");

        Assert.Equal(ScheduleExceptionErrors.DuplicateDate, result.Error);
    }

    [Fact]
    public async Task A_duplicate_created_concurrently_is_a_duplicate()
    {
        var other = ScheduleException.Create(
            _app.Tenant.TenantId,
            new DateOnly(2026, 12, 25),
            ExceptionName.Create("Різдво").Value,
            DailyHours.Closed,
            new DateOnly(2026, 10, 26),
            TestApplication.Now).Value;
        _app.Knowledge.BeforeNextCommit = () => _app.Knowledge.Exceptions.Seed(other);

        var result = await CreateAsync("2026-12-25");

        Assert.Equal(ScheduleExceptionErrors.DuplicateDate, result.Error);
    }

    [Fact]
    public async Task Updates_with_the_loaded_version_and_rejects_a_stale_one()
    {
        var created = (await CreateAsync("2026-12-25")).Value;
        var update = new UpdateScheduleExceptionCommand(created.Id, "2026-12-24", "Святвечір", false, [new IntervalInput("09:00", "13:00")], created.Version);

        var updated = await _sender.Send(update, TestContext.Current.CancellationToken);
        var stale = await _sender.Send(update, TestContext.Current.CancellationToken);

        Assert.Equal(new DateOnly(2026, 12, 24), updated.Value.Date);
        Assert.Equal("Святвечір", updated.Value.Name);
        Assert.NotEqual(created.Version, updated.Value.Version);
        Assert.Equal(KnowledgeErrors.VersionConflict, stale.Error);
    }

    [Fact]
    public async Task Moving_onto_another_exceptions_date_is_a_duplicate()
    {
        await CreateAsync("2026-12-25");
        var second = (await CreateAsync("2026-12-31")).Value;

        var result = await _sender.Send(
            new UpdateScheduleExceptionCommand(second.Id, "2026-12-25", "x", true, [], second.Version),
            TestContext.Current.CancellationToken);

        Assert.Equal(ScheduleExceptionErrors.DuplicateDate, result.Error);
    }

    [Fact]
    public async Task Deletes_with_the_loaded_version()
    {
        var created = (await CreateAsync("2026-12-25")).Value;

        var stale = await _sender.Send(new DeleteScheduleExceptionCommand(created.Id, "v0"), TestContext.Current.CancellationToken);
        var deleted = await _sender.Send(new DeleteScheduleExceptionCommand(created.Id, created.Version), TestContext.Current.CancellationToken);

        Assert.Equal(KnowledgeErrors.VersionConflict, stale.Error);
        Assert.True(deleted.IsSuccess);
        Assert.Empty(_app.Knowledge.ExceptionsOf(_app.Tenant.TenantId));
    }

    [Fact]
    public async Task Another_clinics_exception_is_not_found()
    {
        var created = (await CreateAsync("2026-12-25")).Value;
        _app.Tenant.TenantId = Guid.NewGuid();
        _app.Knowledge.AddTenant(_app.Tenant.TenantId, "Other");

        var update = await _sender.Send(new UpdateScheduleExceptionCommand(created.Id, "2026-12-26", "x", true, [], created.Version), TestContext.Current.CancellationToken);
        var delete = await _sender.Send(new DeleteScheduleExceptionCommand(created.Id, created.Version), TestContext.Current.CancellationToken);

        Assert.Equal(ScheduleExceptionErrors.NotFound, update.Error);
        Assert.Equal(ScheduleExceptionErrors.NotFound, delete.Error);
    }

    [Fact]
    public async Task Hours_list_exceptions_from_twelve_months_ago_in_date_order()
    {
        var old = ScheduleException.Create(_app.Tenant.TenantId, new DateOnly(2025, 6, 1), ExceptionName.Create("Old").Value, DailyHours.Closed, new DateOnly(2025, 1, 1), TestApplication.Now).Value;
        var recent = ScheduleException.Create(_app.Tenant.TenantId, new DateOnly(2026, 1, 7), ExceptionName.Create("Recent").Value, DailyHours.Closed, new DateOnly(2026, 1, 1), TestApplication.Now).Value;
        _app.Knowledge.Exceptions.Seed(old);
        _app.Knowledge.Exceptions.Seed(recent);
        await CreateAsync("2026-12-31");
        await CreateAsync("2026-12-25");

        var hours = await _sender.Send(new GetOpeningHoursQuery(), TestContext.Current.CancellationToken);

        Assert.Equal(["Recent", "Санітарний день", "Санітарний день"], hours.Value.Exceptions.Select(e => e.Name));
        Assert.Equal(
            [new DateOnly(2026, 1, 7), new DateOnly(2026, 12, 25), new DateOnly(2026, 12, 31)],
            hours.Value.Exceptions.Select(e => e.Date));
    }
}
