using Microsoft.AspNetCore.Authentication.JwtBearer;

namespace FrontBuddy.Api.Authentication;

/// <summary>
/// Local signing keys and the <c>dotnet user-jwts</c> issuer exist only for development tokens.
/// Outside Development the identity provider's Authority supplies the keys, so either setting
/// there means a dev token could be accepted: refuse to start.
/// </summary>
internal static class BearerTokenGuard
{
    public const string SchemeSection = "Authentication:Schemes:" + JwtBearerDefaults.AuthenticationScheme;
    public const string DevelopmentIssuer = "dotnet-user-jwts";

    public static void EnsureNoDevelopmentTokens(IConfiguration configuration, IHostEnvironment environment)
    {
        if (environment.IsDevelopment())
        {
            return;
        }

        var scheme = configuration.GetSection(SchemeSection);
        var hasSigningKeys = scheme.GetSection("SigningKeys").GetChildren().Any();
        var trustsDevelopmentIssuer = scheme.GetSection("ValidIssuers").GetChildren()
            .Select(issuer => issuer.Value)
            .Append(scheme["ValidIssuer"])
            .Contains(DevelopmentIssuer, StringComparer.Ordinal);

        if (hasSigningKeys || trustsDevelopmentIssuer)
        {
            throw new InvalidOperationException(
                $"{SchemeSection}:SigningKeys and the '{DevelopmentIssuer}' issuer are only allowed in the Development environment.");
        }
    }
}
