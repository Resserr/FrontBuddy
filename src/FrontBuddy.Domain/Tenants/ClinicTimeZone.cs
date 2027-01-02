using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.Tenants;

/// <summary>
/// The clinic's IANA time zone (e.g. <c>Europe/Kyiv</c>). Opening hours and exception dates are local to it.
/// </summary>
public sealed record ClinicTimeZone
{
    public const int MaximumLength = 64;

    /// <summary>Used only for development seeding and for clinics that existed before time zones were stored.</summary>
    public const string DefaultId = "Europe/Kyiv";

    private ClinicTimeZone(string value, TimeZoneInfo info)
    {
        Value = value;
        Info = info;
    }

    public string Value { get; }

    public TimeZoneInfo Info { get; }

    public static ClinicTimeZone Default => Create(DefaultId).Value;

    public static Result<ClinicTimeZone> Create(string? value)
    {
        var trimmed = value?.Trim();

        if (string.IsNullOrEmpty(trimmed)
            || trimmed.Length > MaximumLength
            || !TimeZoneInfo.TryFindSystemTimeZoneById(trimmed, out var info))
        {
            return TenantErrors.InvalidTimeZone;
        }

        return new ClinicTimeZone(trimmed, info);
    }

    /// <summary>The calendar date in this time zone at <paramref name="utcNow"/>.</summary>
    public DateOnly Today(DateTime utcNow) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utcNow, DateTimeKind.Utc), Info));

    public bool Equals(ClinicTimeZone? other) => other is not null && Value == other.Value;

    public override int GetHashCode() => Value.GetHashCode(StringComparison.Ordinal);
}
