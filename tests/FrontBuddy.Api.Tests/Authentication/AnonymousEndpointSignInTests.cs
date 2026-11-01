using FrontBuddy.Api.Authentication;
using FrontBuddy.Api.Tests.TestSupport;
using FrontBuddy.Domain.Users;
using MediatR;
using Microsoft.AspNetCore.Http;

namespace FrontBuddy.Api.Tests.Authentication;

/// <summary>
/// A token sent to an anonymous endpoint (e.g. the status check) must not run sign-in (FR-011).
/// </summary>
public sealed class AnonymousEndpointSignInTests
{
    private readonly PipelineHarness _harness = new();

    private async Task<(HttpContext Context, bool NextCalled)> RunAsync(string subject, string email)
    {
        var context = _harness.CreateContext(
            clinicScoped: false,
            user: PipelineHarness.Principal(subject, email),
            allowAnonymous: true);
        var nextCalled = false;

        var middleware = new CurrentUserMiddleware(_ =>
        {
            nextCalled = true;
            return Task.CompletedTask;
        });

        await middleware.InvokeAsync(
            context,
            PipelineHarness.Service<ISender>(context),
            PipelineHarness.Service<CurrentUser>(context));

        return (context, nextCalled);
    }

    [Fact]
    public async Task Suspended_user_token_is_not_rejected()
    {
        _harness.Users.AddUser("dev-suspended", "suspended@frontbuddy.dev", UserStatus.Suspended);

        var (context, nextCalled) = await RunAsync("dev-suspended", "suspended@frontbuddy.dev");

        Assert.True(nextCalled);
        Assert.Equal(StatusCodes.Status200OK, context.Response.StatusCode);
    }

    [Fact]
    public async Task Unknown_identity_creates_no_user()
    {
        var (_, nextCalled) = await RunAsync("dev-new", "new@frontbuddy.dev");

        Assert.True(nextCalled);
        Assert.Empty(_harness.Users.Users);
    }
}
