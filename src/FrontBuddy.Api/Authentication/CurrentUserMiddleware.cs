using FrontBuddy.Api.Endpoints;
using FrontBuddy.Application.Users.SignIn;
using MediatR;

namespace FrontBuddy.Api.Authentication;

/// <summary>
/// Runs sign-in for every authenticated request: finds or creates the user, rejects
/// suspended or deleted users, and fills <see cref="CurrentUser"/>.
/// </summary>
internal sealed class CurrentUserMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context, ISender sender, CurrentUser currentUser)
    {
        if (context.User.Identity?.IsAuthenticated != true)
        {
            await next(context);
            return;
        }

        if (!ExternalIdentityClaimsMapper.TryMap(context.User, out var identity))
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return;
        }

        var result = await sender.Send(new SignInCommand(identity), context.RequestAborted);
        if (result.IsFailure)
        {
            await result.ToProblem().ExecuteAsync(context);
            return;
        }

        currentUser.Set(result.Value.UserId, result.Value.PlatformRole);

        await next(context);
    }
}
