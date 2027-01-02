using System.Net;
using System.Text.Json;
using FrontBuddy.Api.Tests.TestSupport;
using FrontBuddy.Domain.TenantMemberships;

namespace FrontBuddy.Api.Tests.Endpoints;

public sealed class KnowledgeHoursEndpointTests : IDisposable
{
    private static readonly string[] DayNames = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
    private readonly KnowledgeApi _api = new();

    public void Dispose() => _api.Dispose();

    private static object Week(string? version, object? monday = null, string? tenantId = null) => new
    {
        days = DayNames.Select(day => day == "monday" && monday is not null
            ? monday
            : day is "saturday" or "sunday"
                ? new { day, closed = true, intervals = Array.Empty<object>() }
                : (object)new { day, closed = false, intervals = new[] { new { start = "09:00", end = "18:00" } } }),
        version,
        tenantId,
    };

    [Fact]
    public async Task Hours_include_the_time_zone_and_no_weekly_schedule_until_saved()
    {
        var response = await _api.SendAsync(HttpMethod.Get, "/api/v1/knowledge/hours");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await KnowledgeApi.JsonAsync(response);
        Assert.Equal("Europe/Kyiv", body.GetProperty("timeZone").GetString());
        Assert.Equal(JsonValueKind.Null, body.GetProperty("weekly").ValueKind);
        Assert.Equal(0, body.GetProperty("exceptions").GetArrayLength());
    }

    [Fact]
    public async Task Saving_the_week_returns_seven_days_and_a_version()
    {
        var response = await _api.SendAsync(HttpMethod.Put, "/api/v1/knowledge/hours/weekly", Week(null));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await KnowledgeApi.JsonAsync(response);
        var days = body.GetProperty("days").EnumerateArray().ToList();
        Assert.Equal(DayNames, days.Select(day => day.GetProperty("day").GetString()));
        Assert.Equal("09:00", days[0].GetProperty("intervals")[0].GetProperty("start").GetString());
        Assert.NotNull(body.GetProperty("version").GetString());
    }

    [Fact]
    public async Task Overlapping_intervals_are_a_validation_error()
    {
        var monday = new
        {
            day = "monday",
            closed = false,
            intervals = new[] { new { start = "09:00", end = "14:00" }, new { start = "13:00", end = "20:00" } },
        };

        var response = await _api.SendAsync(HttpMethod.Put, "/api/v1/knowledge/hours/weekly", Week(null, monday));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var error = (await KnowledgeApi.JsonAsync(response)).GetProperty("errors")[0];
        Assert.Equal("days[0].intervals[1]", error.GetProperty("field").GetString());
        Assert.Equal("Hours.Overlap", error.GetProperty("code").GetString());
    }

    [Fact]
    public async Task Stale_version_is_a_conflict()
    {
        var created = await _api.SendAsync(HttpMethod.Put, "/api/v1/knowledge/hours/weekly", Week(null));
        var version = (await KnowledgeApi.JsonAsync(created)).GetProperty("version").GetString();
        await _api.SendAsync(HttpMethod.Put, "/api/v1/knowledge/hours/weekly", Week(version));

        var stale = await _api.SendAsync(HttpMethod.Put, "/api/v1/knowledge/hours/weekly", Week(version));

        Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
        Assert.Equal("Knowledge.VersionConflict", await KnowledgeApi.CodeAsync(stale));
    }

    [Fact]
    public async Task A_clinic_id_in_the_body_is_ignored()
    {
        var otherClinic = _api.AddClinic(MembershipRole.Owner, "Other clinic");

        var response = await _api.SendAsync(HttpMethod.Put, "/api/v1/knowledge/hours/weekly", Week(null, tenantId: otherClinic.ToString()));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.NotNull(_api.Factory.Knowledge.Weekly(_api.ClinicId));
        Assert.Null(_api.Factory.Knowledge.Weekly(otherClinic));
    }
}
