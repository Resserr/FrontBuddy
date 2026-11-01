using FrontBuddy.Api.Authentication;
using FrontBuddy.Api.Tenancy;
using FrontBuddy.Application.Abstractions.Authentication;
using FrontBuddy.Application.Abstractions.Tenancy;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;

namespace FrontBuddy.Api;

internal static class DependencyInjection
{
    public static IServiceCollection AddApiLayer(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        BearerTokenGuard.EnsureNoDevelopmentTokens(configuration, environment);

        services.AddProblemDetails();

        // Issuer, audiences and (Development only) signing keys come from Authentication:Schemes:Bearer.
        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                // Keep the JWT claim names (iss, sub, email, name) that ExternalIdentityClaimsMapper reads.
                options.MapInboundClaims = false;

                // Fail closed: with no configured issuer or audience, no token is accepted.
                options.TokenValidationParameters.ValidateIssuer = true;
                options.TokenValidationParameters.ValidateAudience = true;
            });

        services.AddAuthorizationBuilder()
            .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());

        services.AddScoped<CurrentUser>();
        services.AddScoped<ICurrentUser>(provider => provider.GetRequiredService<CurrentUser>());

        services.AddScoped<TenantContext>();
        services.AddScoped<ITenantContext>(provider => provider.GetRequiredService<TenantContext>());

        return services;
    }

    public static WebApplication UseApiPipeline(this WebApplication app)
    {
        app.UseExceptionHandler();
        app.UseAuthentication();
        app.UseAuthorization();
        app.UseMiddleware<CurrentUserMiddleware>();
        app.UseMiddleware<TenantContextMiddleware>();

        return app;
    }
}
