using System.Net;
using FrontBuddy.Api.Tests.TestSupport;
using FrontBuddy.Domain.TenantMemberships;

namespace FrontBuddy.Api.Tests.Endpoints;

public sealed class KnowledgeProfileEndpointTests : IDisposable
{
    private const string Url = "/api/v1/knowledge/profile";
    private readonly KnowledgeApi _api = new();

    public void Dispose() => _api.Dispose();

    private static object Profile(string? version, string city = "Тернопіль", string? tenantId = null) => new
    {
        clinicName = "Стоматологія Посмішка",
        city,
        address = "вул. Руська, 18",
        mapLink = "https://maps.app.goo.gl/x",
        receptionPhone = "+380 352 52 14 70",
        secondPhone = "",
        emergencyNumber = "103",
        urgentMessage = "Зателефонуйте нам зараз.",
        privacyNoticeLink = "https://posmishka.ua/privacy",
        version,
        tenantId,
    };

    [Fact]
    public async Task Owner_gets_the_never_saved_profile()
    {
        var response = await _api.SendAsync(HttpMethod.Get, Url);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await KnowledgeApi.JsonAsync(response);
        Assert.Equal("Dev Clinic Ternopil", body.GetProperty("clinicName").GetString());
        Assert.Equal("103", body.GetProperty("emergencyNumber").GetString());
        Assert.Equal(System.Text.Json.JsonValueKind.Null, body.GetProperty("version").ValueKind);
    }

    [Fact]
    public async Task Owner_saves_and_gets_a_new_version()
    {
        var created = await _api.SendAsync(HttpMethod.Put, Url, Profile(version: null));
        Assert.Equal(HttpStatusCode.OK, created.StatusCode);
        var version = (await KnowledgeApi.JsonAsync(created)).GetProperty("version").GetString();

        var updated = await _api.SendAsync(HttpMethod.Put, Url, Profile(version, city: "Львів"));

        Assert.Equal(HttpStatusCode.OK, updated.StatusCode);
        var body = await KnowledgeApi.JsonAsync(updated);
        Assert.Equal("Львів", body.GetProperty("city").GetString());
        Assert.Equal("+380352521470", body.GetProperty("receptionPhone").GetString());
        Assert.NotEqual(version, body.GetProperty("version").GetString());
    }

    [Fact]
    public async Task Invalid_fields_are_listed_in_the_problem()
    {
        var response = await _api.SendAsync(HttpMethod.Put, Url, new
        {
            clinicName = "Clinic",
            city = "Тернопіль",
            address = "вул. Руська, 18",
            mapLink = "http://maps",
            receptionPhone = "0352 52",
            emergencyNumber = "103",
            urgentMessage = "Text",
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var body = await KnowledgeApi.JsonAsync(response);
        Assert.Equal("Validation.Failed", body.GetProperty("code").GetString());
        var fields = body.GetProperty("errors").EnumerateArray()
            .Select(error => (error.GetProperty("field").GetString(), error.GetProperty("code").GetString()))
            .ToList();
        Assert.Equal([("mapLink", "Link.NotHttps"), ("receptionPhone", "Phone.Invalid")], fields);
    }

    [Fact]
    public async Task Stale_version_is_a_conflict()
    {
        var created = await _api.SendAsync(HttpMethod.Put, Url, Profile(version: null));
        var version = (await KnowledgeApi.JsonAsync(created)).GetProperty("version").GetString();
        await _api.SendAsync(HttpMethod.Put, Url, Profile(version, city: "Львів"));

        var stale = await _api.SendAsync(HttpMethod.Put, Url, Profile(version, city: "Київ"));

        Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
        Assert.Equal("Knowledge.VersionConflict", await KnowledgeApi.CodeAsync(stale));
        Assert.Equal("Львів", _api.Factory.Knowledge.Profile(_api.ClinicId)!.City.Value);
    }

    [Fact]
    public async Task A_clinic_id_in_the_body_is_ignored()
    {
        var otherClinic = _api.AddClinic(MembershipRole.Owner, "Other clinic");

        var response = await _api.SendAsync(HttpMethod.Put, Url, Profile(version: null, tenantId: otherClinic.ToString()));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.NotNull(_api.Factory.Knowledge.Profile(_api.ClinicId));
        Assert.Null(_api.Factory.Knowledge.Profile(otherClinic));
    }
}
