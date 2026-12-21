using System.Security.Claims;
using System.Text.Encodings.Web;
using FrontBuddy.Api.Authentication;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace FrontBuddy.Api.Tests.TestSupport;

/// <summary>
/// Stands in for JwtBearer in endpoint tests: turns the X-Test-* request headers into the same
/// claims a token carries. No X-Test-Subject header means an anonymous request.
/// </summary>
internal sealed class TestAuthHandler(
    IOptionsMonitor<AuthenticationSchemeOptions> options,
    ILoggerFactory logger,
    UrlEncoder encoder)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    public const string SchemeName = "Test";
    public const string Issuer = "dotnet-user-jwts";
    public const string SubjectHeader = "X-Test-Subject";
    public const string EmailHeader = "X-Test-Email";
    public const string NameHeader = "X-Test-Name";

    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        var subject = Request.Headers[SubjectHeader].ToString();
        if (subject.Length == 0)
        {
            return Task.FromResult(AuthenticateResult.NoResult());
        }

        List<Claim> claims =
        [
            new(ExternalIdentityClaimsMapper.IssuerClaim, Issuer),
            new(ExternalIdentityClaimsMapper.SubjectClaim, subject),
        ];
        AddIfPresent(claims, ExternalIdentityClaimsMapper.EmailClaim, EmailHeader);
        AddIfPresent(claims, ExternalIdentityClaimsMapper.NameClaim, NameHeader);

        var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, SchemeName));
        return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(principal, SchemeName)));
    }

    private void AddIfPresent(List<Claim> claims, string claimType, string header)
    {
        var value = Request.Headers[header].ToString();
        if (value.Length > 0)
        {
            claims.Add(new Claim(claimType, value));
        }
    }
}
