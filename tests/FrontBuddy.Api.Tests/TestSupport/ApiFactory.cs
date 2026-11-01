using FrontBuddy.Application.Abstractions.Data;
using FrontBuddy.Domain.Users;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace FrontBuddy.Api.Tests.TestSupport;

/// <summary>
/// The real API host with the database ports replaced by in-memory fakes. No SQL Server needed.
/// With <paramref name="useTestAuth"/> the default scheme is <see cref="TestAuthHandler"/>; without it
/// requests go through the real JwtBearer configuration.
/// </summary>
internal sealed class ApiFactory(
    string environment = "Development",
    bool useTestAuth = true,
    IReadOnlyDictionary<string, string?>? settings = null)
    : WebApplicationFactory<Program>
{
    public InMemoryUserStore Users { get; } = new();

    public FakeUserMembershipReader Memberships { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment(environment);
        builder.UseSetting("Database:ConnectionString", "Server=unused;Database=unused");
        builder.UseSetting("Database:InitializeOnStartup", "false");

        foreach (var (key, value) in settings ?? new Dictionary<string, string?>())
        {
            builder.UseSetting(key, value);
        }

        builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<IUserRepository>();
            services.RemoveAll<IUnitOfWork>();
            services.RemoveAll<IUserMembershipReader>();
            services.AddSingleton<IUserRepository>(Users);
            services.AddSingleton<IUnitOfWork>(Users);
            services.AddSingleton<IUserMembershipReader>(Memberships);

            if (useTestAuth)
            {
                services.AddAuthentication(TestAuthHandler.SchemeName)
                    .AddScheme<AuthenticationSchemeOptions, TestAuthHandler>(TestAuthHandler.SchemeName, configureOptions: null);
            }
        });
    }
}
