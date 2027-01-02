using System.Net;
using FrontBuddy.Api.Tenancy;
using FrontBuddy.Api.Tests.TestSupport;
using FrontBuddy.Domain.TenantMemberships;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

namespace FrontBuddy.Api.Tests.Endpoints;

/// <summary>
/// Every knowledge endpoint, found from the routing table, is clinic-scoped and Owner/Administrator only
/// (FR-006, FR-007, SC-002). A new endpoint without the shared filter fails these tests.
/// </summary>
public sealed class KnowledgeAccessTests : IDisposable
{
    private readonly KnowledgeApi _api = new();

    public void Dispose() => _api.Dispose();

    private IReadOnlyList<(HttpMethod Method, string Url, RouteEndpoint Endpoint)> KnowledgeEndpoints()
    {
        _api.Factory.CreateClient();
        var sources = _api.Factory.Services.GetServices<EndpointDataSource>();
        return sources
            .SelectMany(source => source.Endpoints)
            .OfType<RouteEndpoint>()
            .Where(endpoint => endpoint.RoutePattern.RawText?.StartsWith("/api/v1/knowledge", StringComparison.Ordinal) == true)
            .SelectMany(endpoint => endpoint.Metadata.GetMetadata<HttpMethodMetadata>()!.HttpMethods
                .Select(method => (new HttpMethod(method), Url(endpoint), endpoint)))
            .ToList();
    }

    private static string Url(RouteEndpoint endpoint) =>
        endpoint.RoutePattern.RawText!.Replace("{id:guid}", Guid.NewGuid().ToString(), StringComparison.Ordinal)
        + (endpoint.RoutePattern.RawText.Contains("{id:guid}", StringComparison.Ordinal) ? "?version=v1" : string.Empty);

    [Fact]
    public void Every_knowledge_endpoint_requires_the_clinic_and_the_permission()
    {
        var endpoints = KnowledgeEndpoints();

        Assert.NotEmpty(endpoints);
        Assert.All(endpoints, item =>
        {
            Assert.NotNull(item.Endpoint.Metadata.GetMetadata<RequireClinicMetadata>());
            Assert.Equal(ClinicPermission.ManageKnowledge, item.Endpoint.Metadata.GetMetadata<RequiredClinicPermission>()?.Permission);
        });
    }

    [Theory]
    [InlineData(MembershipRole.Receptionist)]
    [InlineData(MembershipRole.Viewer)]
    public async Task Receptionist_and_viewer_are_denied_everywhere_and_nothing_changes(MembershipRole role)
    {
        var clinic = _api.AddClinic(role);

        foreach (var (method, url, _) in KnowledgeEndpoints())
        {
            var response = await _api.SendAsync(method, url, body: method == HttpMethod.Get || method == HttpMethod.Delete ? null : new { }, clinicId: clinic);

            Assert.True(response.StatusCode == HttpStatusCode.Forbidden, $"{method} {url} returned {response.StatusCode}");
            Assert.Equal("Membership.PermissionDenied", await KnowledgeApi.CodeAsync(response));
        }

        Assert.Equal(0, _api.Factory.Knowledge.SaveCount);
    }

    [Theory]
    [InlineData(MembershipRole.Owner)]
    [InlineData(MembershipRole.Administrator)]
    public async Task Owner_and_administrator_pass_the_permission_check(MembershipRole role)
    {
        var clinic = _api.AddClinic(role);

        foreach (var (method, url, _) in KnowledgeEndpoints())
        {
            var response = await _api.SendAsync(method, url, body: method == HttpMethod.Get || method == HttpMethod.Delete ? null : new { }, clinicId: clinic);

            Assert.True(response.StatusCode != HttpStatusCode.Forbidden, $"{method} {url} returned 403");
        }
    }

    [Fact]
    public async Task Missing_clinic_header_is_a_bad_request()
    {
        foreach (var (method, url, _) in KnowledgeEndpoints())
        {
            var response = await _api.SendAsync(method, url, sendClinic: false);

            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            Assert.Equal("Tenant.ClinicHeaderInvalid", await KnowledgeApi.CodeAsync(response));
        }
    }

    [Fact]
    public async Task A_clinic_the_user_does_not_belong_to_is_not_accessible()
    {
        foreach (var (method, url, _) in KnowledgeEndpoints())
        {
            var response = await _api.SendAsync(method, url, clinicId: Guid.NewGuid());

            Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
            Assert.Equal("Tenant.ClinicNotAccessible", await KnowledgeApi.CodeAsync(response));
        }
    }
}
