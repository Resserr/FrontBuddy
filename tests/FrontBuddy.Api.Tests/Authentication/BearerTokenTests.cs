using System.Net;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using FrontBuddy.Api.Tests.TestSupport;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace FrontBuddy.Api.Tests.Authentication;

/// <summary>
/// The real JwtBearer configuration, with tokens shaped like those from <c>dotnet user-jwts</c>.
/// </summary>
public sealed class BearerTokenTests
{
    private const string DevIssuer = "dotnet-user-jwts";
    private const string DevAudience = "http://localhost:5028";
    private static readonly string DevKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));

    private static readonly Dictionary<string, string?> DevSigningKey = new()
    {
        ["Authentication:Schemes:Bearer:SigningKeys:0:Issuer"] = DevIssuer,
        ["Authentication:Schemes:Bearer:SigningKeys:0:Value"] = DevKey,
    };

    private static string CreateToken(
        string? key = null,
        string audience = DevAudience,
        DateTime? expires = null)
    {
        var now = DateTime.UtcNow;
        var expiresOn = expires ?? now.AddHours(1);

        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = DevIssuer,
            Audience = audience,
            IssuedAt = expiresOn.AddHours(-2),
            NotBefore = expiresOn.AddHours(-2),
            Expires = expiresOn,
            Claims = new Dictionary<string, object>
            {
                ["sub"] = "dev-admin",
                ["email"] = "admin@frontbuddy.dev",
                ["name"] = "Dev Admin",
            },
            SigningCredentials = new SigningCredentials(
                new SymmetricSecurityKey(Convert.FromBase64String(key ?? DevKey)),
                SecurityAlgorithms.HmacSha256),
        });
    }

    private static async Task<HttpResponseMessage> GetMeAsync(ApiFactory factory, string? token)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, "/api/v1/me");
        if (token is not null)
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        }

        return await factory.CreateClient().SendAsync(request, TestContext.Current.CancellationToken);
    }

    [Fact]
    public async Task Valid_development_token_signs_in_with_its_claims()
    {
        using var factory = new ApiFactory(useTestAuth: false, settings: DevSigningKey);

        var response = await GetMeAsync(factory, CreateToken());

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var user = Assert.Single(factory.Users.Users);
        Assert.Equal(DevIssuer, user.ExternalIdentity.Issuer);
        Assert.Equal("dev-admin", user.ExternalIdentity.UserId);
        Assert.Equal("admin@frontbuddy.dev", user.Email.Value);
        Assert.Equal("Dev Admin", user.DisplayName.Value);
    }

    [Fact]
    public async Task Missing_token_is_unauthenticated()
    {
        using var factory = new ApiFactory(useTestAuth: false, settings: DevSigningKey);

        var response = await GetMeAsync(factory, token: null);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    public static TheoryData<string> RejectedTokens => new()
    {
        "expired",
        "wrong key",
        "wrong audience",
        "not a jwt",
    };

    [Theory]
    [MemberData(nameof(RejectedTokens))]
    public async Task Invalid_token_is_unauthenticated_and_creates_no_user(string kind)
    {
        using var factory = new ApiFactory(useTestAuth: false, settings: DevSigningKey);
        var token = kind switch
        {
            "expired" => CreateToken(expires: DateTime.UtcNow.AddHours(-1)),
            "wrong key" => CreateToken(key: Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))),
            "wrong audience" => CreateToken(audience: "https://elsewhere.example"),
            _ => "not-a-jwt",
        };

        var response = await GetMeAsync(factory, token);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Empty(factory.Users.Users);
    }

    [Fact]
    public async Task Development_token_is_rejected_outside_development()
    {
        using var factory = new ApiFactory(environment: "Production", useTestAuth: false);

        var response = await GetMeAsync(factory, CreateToken());

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Empty(factory.Users.Users);
    }

    public static TheoryData<string, string> DevelopmentOnlySettings => new()
    {
        { "Authentication:Schemes:Bearer:SigningKeys:0:Value", DevKey },
        { "Authentication:Schemes:Bearer:ValidIssuer", DevIssuer },
        { "Authentication:Schemes:Bearer:ValidIssuers:0", DevIssuer },
    };

    [Theory]
    [MemberData(nameof(DevelopmentOnlySettings))]
    public void Startup_fails_outside_development_with_development_token_settings(string key, string value)
    {
        using var factory = new ApiFactory(
            environment: "Production",
            useTestAuth: false,
            settings: new Dictionary<string, string?> { [key] = value });

        var exception = Assert.ThrowsAny<Exception>(() => factory.CreateClient());

        Assert.Contains(Flatten(exception), inner => inner is InvalidOperationException && inner.Message.Contains("SigningKeys", StringComparison.Ordinal));
    }

    private static IEnumerable<Exception> Flatten(Exception? exception)
    {
        for (; exception is not null; exception = exception.InnerException)
        {
            yield return exception;
        }
    }
}
