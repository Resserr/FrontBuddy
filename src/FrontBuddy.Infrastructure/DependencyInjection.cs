using FrontBuddy.Domain.Tenants;
using FrontBuddy.Infrastructure.Persistence;
using FrontBuddy.Infrastructure.Persistence.Repositories;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace FrontBuddy.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<DatabaseOptions>()
            .Bind(configuration.GetSection(DatabaseOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddScoped<ITenantRepository, TenantRepository>();

        services.AddDbContext<FrontBuddyDbContext>((provider, options) =>
        {
            var databaseOptions = provider
                .GetRequiredService<IOptions<DatabaseOptions>>()
                .Value;

           options.UseSqlServer(databaseOptions.ConnectionString);
        });

        return services;
    }
}
