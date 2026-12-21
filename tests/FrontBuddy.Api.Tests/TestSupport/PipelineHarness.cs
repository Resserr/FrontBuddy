using System.Security.Claims;
using FrontBuddy.Api.Authentication;
using FrontBuddy.Api.Tenancy;
using FrontBuddy.Application;
using FrontBuddy.Application.Abstractions.Authentication;
using FrontBuddy.Application.Abstractions.Data;
using FrontBuddy.Domain.Users;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

namespace FrontBuddy.Api.Tests.TestSupport;

/// <summary>
/// Runs the Api middleware on a <see cref="DefaultHttpContext"/> with the real Application layer over fakes.
/// </summary>
internal sealed class PipelineHarness
{
    public InMemoryUserStore Users { get; } = new();

    public FakeUserMembershipReader Memberships { get; } = new();

    public HttpContext CreateContext(
        bool clinicScoped = true,
        string? clinicHeader = null,
        ClaimsPrincipal? user = null,
        bool allowAnonymous = false)
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddProblemDetails();
        services.AddApplicationLayer();
        services.AddSingleton<IUserRepository>(Users);
        services.AddSingleton<IUnitOfWork>(Users);
        services.AddSingleton<IUserMembershipReader>(Memberships);
        services.AddSingleton(TimeProvider.System);
        services.AddScoped<CurrentUser>();
        services.AddScoped<ICurrentUser>(provider => provider.GetRequiredService<CurrentUser>());
        services.AddScoped<TenantContext>();

        var context = new DefaultHttpContext
        {
            RequestServices = services.BuildServiceProvider().CreateScope().ServiceProvider,
        };
        context.Response.Body = new MemoryStream();

        if (user is not null)
        {
            context.User = user;
        }

        if (clinicHeader is not null)
        {
            context.Request.Headers[TenantContextMiddleware.HeaderName] = clinicHeader;
        }

        List<object> metadata = [];
        if (clinicScoped)
        {
            metadata.Add(RequireClinicMetadata.Instance);
        }

        if (allowAnonymous)
        {
            metadata.Add(new AllowAnonymousAttribute());
        }

        context.SetEndpoint(new Endpoint(_ => Task.CompletedTask, new EndpointMetadataCollection(metadata), "test endpoint"));

        return context;
    }

    public static ClaimsPrincipal Principal(string subject, string email) => new(new ClaimsIdentity(
        [
            new Claim(ExternalIdentityClaimsMapper.IssuerClaim, TestAuthHandler.Issuer),
            new Claim(ExternalIdentityClaimsMapper.SubjectClaim, subject),
            new Claim(ExternalIdentityClaimsMapper.EmailClaim, email),
            new Claim(ExternalIdentityClaimsMapper.NameClaim, subject),
        ],
        "Test"));

    public static T Service<T>(HttpContext context)
        where T : notnull => context.RequestServices.GetRequiredService<T>();

    public static async Task<byte[]> BodyAsync(HttpContext context)
    {
        context.Response.Body.Position = 0;
        using var copy = new MemoryStream();
        await context.Response.Body.CopyToAsync(copy);
        return copy.ToArray();
    }
}
