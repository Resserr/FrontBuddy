using FrontBuddy.Application.Abstractions.Data;
using FrontBuddy.Application.Abstractions.Tenancy;
using FrontBuddy.Domain.ClinicProfiles;
using FrontBuddy.Domain.OpeningHours;
using FrontBuddy.Domain.Tenants;
using FrontBuddy.Domain.Users;
using FrontBuddy.TestSupport.Knowledge;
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

    public InMemoryKnowledgeStore Knowledge { get; } = new();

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
            services.RemoveAll<ITenantRepository>();
            services.RemoveAll<IClinicProfileRepository>();
            services.RemoveAll<IWeeklyScheduleRepository>();
            services.RemoveAll<IScheduleExceptionRepository>();
            services.AddSingleton<IUserMembershipReader>(Memberships);
            services.AddSingleton(Knowledge);
            services.AddScoped(provider => new KnowledgeSession(Knowledge, provider.GetRequiredService<ITenantContext>()));
            services.AddScoped<ITenantRepository>(provider => provider.GetRequiredService<KnowledgeSession>());
            services.AddScoped<IClinicProfileRepository>(provider => provider.GetRequiredService<KnowledgeSession>());
            services.AddScoped<IWeeklyScheduleRepository>(provider => provider.GetRequiredService<KnowledgeSession>());
            services.AddScoped<IScheduleExceptionRepository>(provider => provider.GetRequiredService<KnowledgeSession>());
            services.AddScoped<IUnitOfWork>(provider =>
                new CompositeUnitOfWork(Users, provider.GetRequiredService<KnowledgeSession>()));

            if (useTestAuth)
            {
                services.AddAuthentication(TestAuthHandler.SchemeName)
                    .AddScheme<AuthenticationSchemeOptions, TestAuthHandler>(TestAuthHandler.SchemeName, configureOptions: null);
            }
        });
    }
}
