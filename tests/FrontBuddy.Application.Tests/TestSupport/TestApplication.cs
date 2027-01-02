using FrontBuddy.Application.Abstractions.Authentication;
using FrontBuddy.Application.Abstractions.Data;
using FrontBuddy.Application.Abstractions.Tenancy;
using FrontBuddy.Domain.ClinicProfiles;
using FrontBuddy.Domain.OpeningHours;
using FrontBuddy.Domain.Tenants;
using FrontBuddy.Domain.Users;
using FrontBuddy.TestSupport.Knowledge;
using MediatR;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Time.Testing;

namespace FrontBuddy.Application.Tests.TestSupport;

/// <summary>
/// The real Application layer (MediatR + handlers) wired to in-memory fakes.
/// Tests go through <see cref="ISender"/>, the layer's public entry point.
/// </summary>
internal sealed class TestApplication
{
    public static readonly DateTime Now = new(2026, 10, 25, 12, 0, 0, DateTimeKind.Utc);

    public InMemoryUserStore Users { get; } = new();

    public FakeUserMembershipReader Memberships { get; } = new();

    public FakeCurrentUser CurrentUser { get; } = new();

    public InMemoryKnowledgeStore Knowledge { get; } = new();

    public FakeTenantContext Tenant { get; } = new();

    public FakeTimeProvider Time { get; } = new(new DateTimeOffset(Now));

    public ListLoggerProvider Logs { get; } = new();

    public ISender CreateSender()
    {
        var services = new ServiceCollection();
        services.AddLogging(logging => logging.AddProvider(Logs));
        services.AddApplicationLayer();
        services.AddSingleton<IUserRepository>(Users);
        services.AddSingleton<IUserMembershipReader>(Memberships);
        services.AddSingleton<ICurrentUser>(CurrentUser);
        services.AddSingleton<ITenantContext>(Tenant);
        services.AddSingleton(Knowledge);
        services.AddSingleton<KnowledgeSession>();
        services.AddSingleton<ITenantRepository>(provider => provider.GetRequiredService<KnowledgeSession>());
        services.AddSingleton<IClinicProfileRepository>(provider => provider.GetRequiredService<KnowledgeSession>());
        services.AddSingleton<IWeeklyScheduleRepository>(provider => provider.GetRequiredService<KnowledgeSession>());
        services.AddSingleton<IScheduleExceptionRepository>(provider => provider.GetRequiredService<KnowledgeSession>());
        services.AddSingleton<IUnitOfWork>(provider =>
            new CompositeUnitOfWork(Users, provider.GetRequiredService<KnowledgeSession>()));
        services.AddSingleton<TimeProvider>(Time);

        return services.BuildServiceProvider().GetRequiredService<ISender>();
    }

    public User AddUser(
        string subject = "subject-1",
        string email = "anna@clinic.ua",
        string displayName = "Anna",
        UserStatus status = UserStatus.Active,
        string issuer = "https://issuer.test")
    {
        var user = User.Create(
            ExternalIdentity.Create(issuer, subject).Value,
            EmailAddress.Create(email).Value,
            DisplayName.Create(displayName).Value,
            Now.AddDays(-1));

        switch (status)
        {
            case UserStatus.Active:
                user.Activate(Now.AddDays(-1));
                break;
            case UserStatus.Suspended:
                user.Suspend(Now.AddDays(-1));
                break;
            case UserStatus.Deleted:
                user.Delete(Now.AddDays(-1));
                break;
        }

        Users.Users.Add(user);
        return user;
    }
}
