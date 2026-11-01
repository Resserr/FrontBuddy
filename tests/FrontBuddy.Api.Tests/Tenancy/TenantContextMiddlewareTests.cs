using System.Text.Json;
using FrontBuddy.Api.Authentication;
using FrontBuddy.Api.Tenancy;
using FrontBuddy.Api.Tests.TestSupport;
using FrontBuddy.Domain.TenantMemberships;
using FrontBuddy.Domain.Tenants;
using FrontBuddy.Domain.Users;
using Microsoft.AspNetCore.Http;

namespace FrontBuddy.Api.Tests.Tenancy;

public sealed class TenantContextMiddlewareTests
{
    private readonly PipelineHarness _harness = new();
    private readonly User _user;
    private bool _nextCalled;

    public TenantContextMiddlewareTests()
    {
        _user = _harness.Users.AddUser("dev-admin", "admin@frontbuddy.dev");
    }

    private async Task<HttpContext> RunAsync(string? clinicHeader, bool clinicScoped = true)
    {
        var context = _harness.CreateContext(clinicScoped, clinicHeader);
        PipelineHarness.Service<CurrentUser>(context).Set(_user.Id, PlatformRole.None);

        var middleware = new TenantContextMiddleware(_ =>
        {
            _nextCalled = true;
            return Task.CompletedTask;
        });

        await middleware.InvokeAsync(
            context,
            PipelineHarness.Service<MediatR.ISender>(context),
            PipelineHarness.Service<CurrentUser>(context),
            PipelineHarness.Service<TenantContext>(context));

        return context;
    }

    private async Task AssertBadRequestAsync(HttpContext context)
    {
        Assert.Equal(StatusCodes.Status400BadRequest, context.Response.StatusCode);
        using var body = JsonDocument.Parse(await PipelineHarness.BodyAsync(context));
        Assert.Equal("Tenant.ClinicHeaderInvalid", body.RootElement.GetProperty("code").GetString());
        Assert.False(_nextCalled);
        Assert.Throws<InvalidOperationException>(() => PipelineHarness.Service<TenantContext>(context).TenantId);
        Assert.Equal(0, _harness.Memberships.Calls);
    }

    [Fact]
    public async Task Missing_header_is_a_bad_request()
    {
        await AssertBadRequestAsync(await RunAsync(clinicHeader: null));
    }

    [Theory]
    [InlineData("not-a-guid")]
    [InlineData("")]
    public async Task Malformed_header_is_a_bad_request(string header)
    {
        await AssertBadRequestAsync(await RunAsync(header));
    }

    [Fact]
    public async Task Accessible_membership_resolves_the_tenant_from_the_stored_row()
    {
        var membership = _harness.Memberships.Add(_user.Id, "Clinic", role: MembershipRole.Owner);

        var context = await RunAsync(membership.TenantId.ToString());

        Assert.True(_nextCalled);
        var tenant = PipelineHarness.Service<TenantContext>(context);
        Assert.Equal(membership.TenantId, tenant.TenantId);
        Assert.Equal(MembershipRole.Owner, tenant.Role);
    }

    [Fact]
    public async Task Onboarding_clinic_is_accessible()
    {
        var membership = _harness.Memberships.Add(_user.Id, "Clinic", TenantStatus.InProgress);

        await RunAsync(membership.TenantId.ToString());

        Assert.True(_nextCalled);
    }

    [Fact]
    public async Task Every_rejection_returns_the_same_forbidden_response_and_stops_the_pipeline()
    {
        var notMine = _harness.Memberships.Add(Guid.NewGuid(), "Someone else's clinic");
        var inactiveMembership = _harness.Memberships.Add(_user.Id, "Deactivated", membershipStatus: MembershipStatus.Inactive);
        var invited = _harness.Memberships.Add(_user.Id, "Invited", membershipStatus: MembershipStatus.Created);
        var removedClinic = _harness.Memberships.Add(_user.Id, "Removed", TenantStatus.Removed);
        var inactiveClinic = _harness.Memberships.Add(_user.Id, "Inactive", TenantStatus.Inactive);
        Guid[] rejected = [Guid.NewGuid(), notMine.TenantId, inactiveMembership.TenantId, invited.TenantId, removedClinic.TenantId, inactiveClinic.TenantId];

        var responses = new List<(int Status, string? ContentType, string CacheControl, byte[] Body)>();
        foreach (var tenantId in rejected)
        {
            var context = await RunAsync(tenantId.ToString());

            Assert.False(_nextCalled);
            Assert.Throws<InvalidOperationException>(() => PipelineHarness.Service<TenantContext>(context).TenantId);
            responses.Add((
                context.Response.StatusCode,
                context.Response.ContentType,
                context.Response.Headers.CacheControl.ToString(),
                await PipelineHarness.BodyAsync(context)));
        }

        var first = responses[0];
        Assert.Equal(StatusCodes.Status403Forbidden, first.Status);
        Assert.Equal("application/problem+json", first.ContentType);
        Assert.Equal("no-store", first.CacheControl);
        using var body = JsonDocument.Parse(first.Body);
        Assert.Equal("Tenant.ClinicNotAccessible", body.RootElement.GetProperty("code").GetString());
        Assert.False(body.RootElement.TryGetProperty("traceId", out _));
        Assert.All(responses, response =>
        {
            Assert.Equal(first.Status, response.Status);
            Assert.Equal(first.ContentType, response.ContentType);
            Assert.Equal(first.CacheControl, response.CacheControl);
            Assert.Equal(first.Body, response.Body);
        });
    }

    [Fact]
    public async Task Endpoints_that_are_not_clinic_scoped_ignore_the_header()
    {
        var context = await RunAsync(Guid.NewGuid().ToString(), clinicScoped: false);

        Assert.True(_nextCalled);
        Assert.Throws<InvalidOperationException>(() => PipelineHarness.Service<TenantContext>(context).TenantId);
        Assert.Equal(0, _harness.Memberships.Calls);
    }

    [Fact]
    public void Reading_an_unresolved_tenant_context_throws()
    {
        var tenant = new TenantContext();

        Assert.Throws<InvalidOperationException>(() => tenant.TenantId);
        Assert.Throws<InvalidOperationException>(() => tenant.Role);
    }
}
