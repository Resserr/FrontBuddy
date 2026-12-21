using System.Text.Json;
using FrontBuddy.Api.Endpoints;
using FrontBuddy.Application.Abstractions.Authentication;
using FrontBuddy.Application.Tenancy.ResolveClinicAccess;
using FrontBuddy.Domain.Tenants;
using MediatR;

namespace FrontBuddy.Api.Tenancy;

/// <summary>
/// The single place that resolves the clinic for a request (FR-015a). Reads only the
/// <c>X-Clinic-Id</c> header, never the route, query or body.
/// </summary>
internal sealed class TenantContextMiddleware(RequestDelegate next)
{
    public const string HeaderName = "X-Clinic-Id";

    // Identical for every rejection reason (FR-015b): no traceId or other per-request data.
    private static readonly byte[] ForbiddenBody = JsonSerializer.SerializeToUtf8Bytes(new
    {
        type = "https://tools.ietf.org/html/rfc9110#section-15.5.4",
        title = "Forbidden",
        status = StatusCodes.Status403Forbidden,
        detail = TenantErrors.ClinicNotAccessible.Name,
        code = TenantErrors.ClinicNotAccessible.Code,
    });

    public async Task InvokeAsync(HttpContext context, ISender sender, ICurrentUser currentUser, TenantContext tenantContext)
    {
        if (context.GetEndpoint()?.Metadata.GetMetadata<RequireClinicMetadata>() is null)
        {
            await next(context);
            return;
        }

        if (!Guid.TryParse(context.Request.Headers[HeaderName].ToString(), out var tenantId))
        {
            await TenantErrors.ClinicHeaderInvalid.ToProblem().ExecuteAsync(context);
            return;
        }

        var result = await sender.Send(new ResolveClinicAccessQuery(currentUser.UserId, tenantId), context.RequestAborted);
        if (result.IsFailure)
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            context.Response.ContentType = "application/problem+json";
            context.Response.Headers.CacheControl = "no-store";
            await context.Response.Body.WriteAsync(ForbiddenBody, context.RequestAborted);
            return;
        }

        tenantContext.Set(result.Value.TenantId, result.Value.Role);

        await next(context);
    }
}
