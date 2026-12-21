using System.Text.Json;
using FrontBuddy.Api.Authentication;
using FrontBuddy.Api.Tenancy;
using FrontBuddy.Api.Tests.TestSupport;
using FrontBuddy.Domain.Users;
using MediatR;
using Microsoft.AspNetCore.Http;

namespace FrontBuddy.Api.Tests.Tenancy;

public sealed class SuspendedUserClinicRequestTests
{
    [Fact]
    public async Task Suspended_user_is_rejected_before_tenant_resolution()
    {
        var harness = new PipelineHarness();
        var user = harness.Users.AddUser("dev-suspended", "suspended@frontbuddy.dev", UserStatus.Suspended);
        var membership = harness.Memberships.Add(user.Id, "Clinic");
        var context = harness.CreateContext(
            clinicHeader: membership.TenantId.ToString(),
            user: PipelineHarness.Principal("dev-suspended", "suspended@frontbuddy.dev"));
        var endpointCalled = false;

        var tenantMiddleware = new TenantContextMiddleware(_ =>
        {
            endpointCalled = true;
            return Task.CompletedTask;
        });
        var currentUserMiddleware = new CurrentUserMiddleware(next => tenantMiddleware.InvokeAsync(
            next,
            PipelineHarness.Service<ISender>(next),
            PipelineHarness.Service<CurrentUser>(next),
            PipelineHarness.Service<TenantContext>(next)));

        await currentUserMiddleware.InvokeAsync(
            context,
            PipelineHarness.Service<ISender>(context),
            PipelineHarness.Service<CurrentUser>(context));

        Assert.Equal(StatusCodes.Status403Forbidden, context.Response.StatusCode);
        using var body = JsonDocument.Parse(await PipelineHarness.BodyAsync(context));
        Assert.Equal("User.NotActive", body.RootElement.GetProperty("code").GetString());
        Assert.Equal(0, harness.Memberships.Calls);
        Assert.False(endpointCalled);
    }
}
