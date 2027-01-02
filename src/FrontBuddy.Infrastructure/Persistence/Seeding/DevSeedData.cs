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

    // Clinic knowledge (sample values from docs/design/source/KnowledgeProfile.dc.html / KnowledgeHours.dc.html).
    public static readonly SeedProfile TernopilProfile = new(
        City: "Тернопіль",
        Address: "вул. Руська, 18, 2 поверх",
        MapLink: "https://maps.app.goo.gl/Posmishka-Ternopil",
        ReceptionPhone: "+380352521470",
        SecondPhone: "+380673521470",
        EmergencyNumber: "103",
        UrgentMessage: "Ваші симптоми можуть потребувати невідкладної допомоги. Зателефонуйте нам зараз: +380 352 52 14 70. Якщо важко дихати чи ковтати або набряк швидко росте — телефонуйте 103.",
        PrivacyNoticeLink: "https://posmishka.ua/privacy");

    public static readonly SeedProfile LvivProfile = new(
        City: "Львів",
        Address: "вул. Городоцька, 45",
        MapLink: "https://maps.app.goo.gl/Dev-Clinic-Lviv",
        ReceptionPhone: "+380322451020",
        SecondPhone: null,
        EmergencyNumber: "103",
        UrgentMessage: "Ваші симптоми можуть потребувати невідкладної допомоги. Зателефонуйте нам зараз: +380 32 245 10 20. Якщо стан погіршується — телефонуйте 103.",
        PrivacyNoticeLink: null);

    /// <summary>Monday first: (closed, intervals).</summary>
    public static readonly (bool Closed, (string Start, string End)[] Intervals)[] TernopilWeek =
    [
        (false, [("09:00", "20:00")]),
        (false, [("09:00", "20:00")]),
        (false, [("09:00", "13:00"), ("14:00", "20:00")]),
        (false, [("09:00", "20:00")]),
        (false, [("09:00", "20:00")]),
        (false, [("09:00", "15:00")]),
        (true, []),
    ];

    public static readonly (bool Closed, (string Start, string End)[] Intervals)[] LvivWeek =
    [
        (false, [("09:00", "18:00")]),
        (false, [("09:00", "18:00")]),
        (false, [("09:00", "18:00")]),
        (false, [("09:00", "18:00")]),
        (false, [("09:00", "18:00")]),
        (true, []),
        (true, []),
    ];
}

internal sealed record SeedProfile(
    string City,
    string Address,
    string MapLink,
    string ReceptionPhone,
    string? SecondPhone,
    string EmergencyNumber,
    string UrgentMessage,
    string? PrivacyNoticeLink);
