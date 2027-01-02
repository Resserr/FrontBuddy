using FrontBuddy.Application.Abstractions.Data;
using FrontBuddy.Domain.ClinicProfiles;
using FrontBuddy.Domain.OpeningHours;
using FrontBuddy.Domain.Tenants;
using FrontBuddy.Domain.Users;
using FrontBuddy.Infrastructure.Persistence;
using FrontBuddy.Infrastructure.Persistence.Repositories;
using FrontBuddy.Infrastructure.Persistence.Seeding;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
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

        services.AddDbContext<FrontBuddyDbContext>((provider, options) =>
        {
            var databaseOptions = provider
                .GetRequiredService<IOptions<DatabaseOptions>>()
                .Value;

            options.UseSqlServer(databaseOptions.ConnectionString);

            // EF logs failed saves with the SQL Server message, which quotes the duplicate key value
            // (e.g. an email). Logs carry ids only, so don't log it here: unique violations are
            // translated in FrontBuddyDbContext, and any other failure still propagates.
            options.ConfigureWarnings(warnings => warnings.Ignore(CoreEventId.SaveChangesFailed));
        });

        services.AddScoped<IUnitOfWork>(provider => provider.GetRequiredService<FrontBuddyDbContext>());
        services.AddScoped<ITenantRepository, TenantRepository>();
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<IUserMembershipReader, UserMembershipReader>();
        services.AddScoped<IClinicProfileRepository, ClinicProfileRepository>();
        services.AddScoped<IWeeklyScheduleRepository, WeeklyScheduleRepository>();
        services.AddScoped<IScheduleExceptionRepository, ScheduleExceptionRepository>();
        services.AddSingleton(TimeProvider.System);

        return services;
    }

    /// <summary>
    /// Development only: applies pending migrations and inserts the fixed dev dataset.
    /// </summary>
    public static async Task InitializeDevelopmentDatabaseAsync(this IServiceProvider services, CancellationToken cancellationToken = default)
    {
        await using var scope = services.CreateAsyncScope();
        var context = scope.ServiceProvider.GetRequiredService<FrontBuddyDbContext>();
        var timeProvider = scope.ServiceProvider.GetRequiredService<TimeProvider>();

        await context.Database.MigrateAsync(cancellationToken);
        await DevelopmentSeeder.SeedAsync(context, timeProvider.GetUtcNow().UtcDateTime, cancellationToken);
    }
}
