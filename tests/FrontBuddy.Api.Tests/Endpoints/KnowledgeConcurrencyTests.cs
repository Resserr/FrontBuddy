using System.Net;
using FrontBuddy.Api.Tests.TestSupport;

namespace FrontBuddy.Api.Tests.Endpoints;

/// <summary>
/// Two editors load the same data; the first save wins and the second is refused, never silently
/// overwriting (FR-016, SC-004).
/// </summary>
public sealed class KnowledgeConcurrencyTests : IDisposable
{
    private static readonly string[] DayNames = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
    private readonly KnowledgeApi _api = new();

    public void Dispose() => _api.Dispose();

    private static object Week(string? version, string mondayEnd) => new
    {
        days = DayNames.Select(day => new { day, closed = false, intervals = new[] { new { start = "09:00", end = day == "monday" ? mondayEnd : "18:00" } } }),
        version,
    };

    private async Task<string> VersionAsync(HttpResponseMessage response) =>
        (await KnowledgeApi.JsonAsync(response)).GetProperty("version").GetString()!;

    [Fact]
    public async Task Weekly_schedule_second_editor_is_refused()
    {
        var loaded = await VersionAsync(await _api.SendAsync(HttpMethod.Put, "/api/v1/knowledge/hours/weekly", Week(null, "18:00")));

        var first = await _api.SendAsync(HttpMethod.Put, "/api/v1/knowledge/hours/weekly", Week(loaded, "20:00"));
        var second = await _api.SendAsync(HttpMethod.Put, "/api/v1/knowledge/hours/weekly", Week(loaded, "15:00"));

        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
        Assert.Equal("Knowledge.VersionConflict", await KnowledgeApi.CodeAsync(second));
        Assert.Equal("20:00", _api.Factory.Knowledge.Weekly(_api.ClinicId)!.HoursOn(DayOfWeek.Monday).Intervals[0].End);
    }

    [Fact]
    public async Task Exception_second_editor_is_refused()
    {
        var date = $"{DateTime.UtcNow.Year + 1}-12-31";
        var created = await _api.SendAsync(HttpMethod.Post, "/api/v1/knowledge/hours/exceptions", new { date, name = "Скорочений день", closed = true });
        var body = await KnowledgeApi.JsonAsync(created);
        var id = body.GetProperty("id").GetString();
        var loaded = body.GetProperty("version").GetString();

        var first = await _api.SendAsync(HttpMethod.Put, $"/api/v1/knowledge/hours/exceptions/{id}", new { date, name = "Перший", closed = true, version = loaded });
        var second = await _api.SendAsync(HttpMethod.Put, $"/api/v1/knowledge/hours/exceptions/{id}", new { date, name = "Другий", closed = true, version = loaded });

        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
        Assert.Equal("Перший", _api.Factory.Knowledge.ExceptionsOf(_api.ClinicId).Single().Name.Value);
    }
}
