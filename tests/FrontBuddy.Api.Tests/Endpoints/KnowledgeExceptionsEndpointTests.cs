using System.Net;
using FrontBuddy.Api.Tests.TestSupport;
using FrontBuddy.Domain.TenantMemberships;

namespace FrontBuddy.Api.Tests.Endpoints;

public sealed class KnowledgeExceptionsEndpointTests : IDisposable
{
    private const string Url = "/api/v1/knowledge/hours/exceptions";
    private static readonly string NextYear = $"{DateTime.UtcNow.Year + 1}-12-25";
    private readonly KnowledgeApi _api = new();

    public void Dispose() => _api.Dispose();

    private static object Exception(string date, string? version = null) =>
        new { date, name = "Різдво", closed = true, intervals = Array.Empty<object>(), version };

    private async Task<(string Id, string Version)> CreateAsync(string date, Guid? clinic = null)
    {
        var response = await _api.SendAsync(HttpMethod.Post, Url, Exception(date), clinicId: clinic);
        var body = await KnowledgeApi.JsonAsync(response);
        return (body.GetProperty("id").GetString()!, body.GetProperty("version").GetString()!);
    }

    [Fact]
    public async Task Creating_returns_201_with_a_location()
    {
        var response = await _api.SendAsync(HttpMethod.Post, Url, Exception(NextYear));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var body = await KnowledgeApi.JsonAsync(response);
        Assert.Equal(NextYear, body.GetProperty("date").GetString());
        Assert.EndsWith(body.GetProperty("id").GetString()!, response.Headers.Location!.ToString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_past_date_is_a_validation_error()
    {
        var response = await _api.SendAsync(HttpMethod.Post, Url, Exception("2020-01-01"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var error = (await KnowledgeApi.JsonAsync(response)).GetProperty("errors")[0];
        Assert.Equal("date", error.GetProperty("field").GetString());
        Assert.Equal("Exception.DateInPast", error.GetProperty("code").GetString());
    }

    [Fact]
    public async Task A_duplicate_date_is_a_conflict_with_its_own_code()
    {
        await CreateAsync(NextYear);

        var response = await _api.SendAsync(HttpMethod.Post, Url, Exception(NextYear));

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("ScheduleException.DuplicateDate", await KnowledgeApi.CodeAsync(response));
    }

    [Fact]
    public async Task Update_and_delete_use_the_version()
    {
        var (id, version) = await CreateAsync(NextYear);

        var updated = await _api.SendAsync(HttpMethod.Put, $"{Url}/{id}", Exception(NextYear, version));
        var stale = await _api.SendAsync(HttpMethod.Delete, $"{Url}/{id}?version={Uri.EscapeDataString(version)}");
        var newVersion = (await KnowledgeApi.JsonAsync(updated)).GetProperty("version").GetString()!;
        var deleted = await _api.SendAsync(HttpMethod.Delete, $"{Url}/{id}?version={Uri.EscapeDataString(newVersion)}");

        Assert.Equal(HttpStatusCode.OK, updated.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
        Assert.Equal("Knowledge.VersionConflict", await KnowledgeApi.CodeAsync(stale));
        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        Assert.Empty(_api.Factory.Knowledge.ExceptionsOf(_api.ClinicId));
    }

    [Fact]
    public async Task Another_clinics_exception_is_not_found()
    {
        var otherClinic = _api.AddClinic(MembershipRole.Owner, "Other clinic");
        var (id, version) = await CreateAsync(NextYear, otherClinic);

        var update = await _api.SendAsync(HttpMethod.Put, $"{Url}/{id}", Exception(NextYear, version));
        var delete = await _api.SendAsync(HttpMethod.Delete, $"{Url}/{id}?version={Uri.EscapeDataString(version)}");

        Assert.Equal(HttpStatusCode.NotFound, update.StatusCode);
        Assert.Equal("ScheduleException.NotFound", await KnowledgeApi.CodeAsync(update));
        Assert.Equal(HttpStatusCode.NotFound, delete.StatusCode);
        Assert.Single(_api.Factory.Knowledge.ExceptionsOf(otherClinic));
    }

    [Fact]
    public async Task Hours_list_the_exceptions()
    {
        await CreateAsync(NextYear);

        var response = await _api.SendAsync(HttpMethod.Get, "/api/v1/knowledge/hours");

        var exceptions = (await KnowledgeApi.JsonAsync(response)).GetProperty("exceptions");
        Assert.Equal(1, exceptions.GetArrayLength());
        Assert.True(exceptions[0].GetProperty("closed").GetBoolean());
    }
}
