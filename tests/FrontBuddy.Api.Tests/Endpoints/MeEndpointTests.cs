using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FrontBuddy.Api.Tenancy;
using FrontBuddy.Api.Tests.TestSupport;
using FrontBuddy.Domain.TenantMemberships;
using FrontBuddy.Domain.Tenants;
using FrontBuddy.Domain.Users;

namespace FrontBuddy.Api.Tests.Endpoints;

public sealed class MeEndpointTests : IDisposable
{
    private readonly ApiFactory _factory = new();

    public void Dispose() => _factory.Dispose();

    private async Task<HttpResponseMessage> GetMeAsync(string? subject, string? email = null, string? name = null, string? clinicId = null)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, "/api/v1/me");
        AddHeader(request, TestAuthHandler.SubjectHeader, subject);
        AddHeader(request, TestAuthHandler.EmailHeader, email);
        AddHeader(request, TestAuthHandler.NameHeader, name);
        AddHeader(request, TenantContextMiddleware.HeaderName, clinicId);

        return await _factory.CreateClient().SendAsync(request, TestContext.Current.CancellationToken);
    }

    private static void AddHeader(HttpRequestMessage request, string name, string? value)
    {
        if (value is not null)
        {
            request.Headers.Add(name, value);
        }
    }

    private static async Task<string?> ProblemCodeAsync(HttpResponseMessage response)
    {
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        return document.RootElement.GetProperty("code").GetString();
    }

    [Fact]
    public async Task Anonymous_request_is_unauthenticated()
    {
        var response = await GetMeAsync(subject: null);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Identity_without_email_is_unauthenticated_and_creates_no_user()
    {
        var response = await GetMeAsync("onlysubject");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Empty(_factory.Users.Users);
    }

    [Fact]
    public async Task Returns_the_user_with_accessible_memberships()
    {
        var user = _factory.Users.AddUser("dev-admin", "admin@frontbuddy.dev");
        user.GrantPlatformAdmin(DateTime.UtcNow);
        var owner = _factory.Memberships.Add(user.Id, "Dev Clinic Ternopil", role: MembershipRole.Owner);
        var receptionist = _factory.Memberships.Add(user.Id, "Dev Clinic Lviv", TenantStatus.InProgress, role: MembershipRole.Receptionist);
        _factory.Memberships.Add(user.Id, "Closed clinic", TenantStatus.Removed);

        var response = await GetMeAsync("dev-admin", "admin@frontbuddy.dev", "Dev Admin");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>(TestContext.Current.CancellationToken);
        Assert.Equal(user.Id, body.GetProperty("id").GetGuid());
        Assert.Equal("admin@frontbuddy.dev", body.GetProperty("email").GetString());
        Assert.Equal("Dev Admin", body.GetProperty("displayName").GetString());
        Assert.Equal("Admin", body.GetProperty("platformRole").GetString());
        var memberships = body.GetProperty("memberships").EnumerateArray().ToList();
        Assert.Equal(2, memberships.Count);
        Assert.Equal(receptionist.TenantId, memberships[0].GetProperty("tenantId").GetGuid());
        Assert.Equal("Dev Clinic Lviv", memberships[0].GetProperty("tenantName").GetString());
        Assert.Equal("Receptionist", memberships[0].GetProperty("role").GetString());
        Assert.Equal(owner.TenantId, memberships[1].GetProperty("tenantId").GetGuid());
        Assert.Equal("Owner", memberships[1].GetProperty("role").GetString());
    }

    [Fact]
    public async Task First_request_from_a_new_identity_creates_one_user()
    {
        var first = await GetMeAsync("dev-new", "new@frontbuddy.dev", "New Person");
        var second = await GetMeAsync("dev-new", "new@frontbuddy.dev", "New Person");

        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        Assert.Equal(HttpStatusCode.OK, second.StatusCode);
        var user = Assert.Single(_factory.Users.Users);
        Assert.Equal(UserStatus.Active, user.Status);
        Assert.Equal(PlatformRole.None, user.PlatformRole);
    }

    [Fact]
    public async Task Suspended_user_is_forbidden()
    {
        _factory.Users.AddUser("dev-suspended", "suspended@frontbuddy.dev", UserStatus.Suspended);

        var response = await GetMeAsync("dev-suspended", "suspended@frontbuddy.dev", "S");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Equal("User.NotActive", await ProblemCodeAsync(response));
    }

    [Fact]
    public async Task Email_owned_by_another_identity_is_a_conflict()
    {
        _factory.Users.AddUser("dev-admin", "admin@frontbuddy.dev");

        var response = await GetMeAsync("other", "admin@frontbuddy.dev", "Clash");

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("User.EmailInUse", await ProblemCodeAsync(response));
        Assert.Single(_factory.Users.Users);
    }

    [Fact]
    public async Task Clinic_header_is_ignored_on_me()
    {
        _factory.Users.AddUser("dev-admin", "admin@frontbuddy.dev");

        var response = await GetMeAsync("dev-admin", "admin@frontbuddy.dev", "Dev Admin", clinicId: Guid.NewGuid().ToString());

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Missing_name_falls_back_to_the_email_local_part()
    {
        var response = await GetMeAsync("dev-nameless", "nameless@frontbuddy.dev");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("nameless", Assert.Single(_factory.Users.Users).DisplayName.Value);
    }
}
