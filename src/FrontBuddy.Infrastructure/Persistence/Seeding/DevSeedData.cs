namespace FrontBuddy.Infrastructure.Persistence.Seeding;

/// <summary>
/// Fixed development dataset. Mirrored in src/FrontBuddy.Api/FrontBuddy.Api.http.
/// </summary>
internal static class DevSeedData
{
    // Issuer of tokens from `dotnet user-jwts`; the admin's subject is its --name.
    public const string Issuer = "dotnet-user-jwts";

    public static readonly Guid AdminUserId = new("d0000000-0000-0000-0000-000000000001");
    public const string AdminSubject = "dev-admin";
    public const string AdminEmail = "admin@frontbuddy.dev";
    public const string AdminDisplayName = "Dev Admin";

    public static readonly Guid TernopilClinicId = new("c0000000-0000-0000-0000-000000000001");
    public const string TernopilClinicName = "Dev Clinic Ternopil";

    public static readonly Guid LvivClinicId = new("c0000000-0000-0000-0000-000000000002");
    public const string LvivClinicName = "Dev Clinic Lviv";
}
