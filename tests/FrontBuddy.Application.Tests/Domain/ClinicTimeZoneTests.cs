using FrontBuddy.Domain.Tenants;

namespace FrontBuddy.Application.Tests.Domain;

public sealed class ClinicTimeZoneTests
{
    [Theory]
    [InlineData("Europe/Kyiv")]
    [InlineData(" Europe/Warsaw ")]
    [InlineData("UTC")]
    public void Accepts_known_iana_zones(string value)
    {
        var result = ClinicTimeZone.Create(value);

        Assert.True(result.IsSuccess);
        Assert.Equal(value.Trim(), result.Value.Value);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("Mars/Base")]
    public void Rejects_unknown_or_empty_zones(string? value)
    {
        var result = ClinicTimeZone.Create(value);

        Assert.True(result.IsFailure);
        Assert.Equal(TenantErrors.InvalidTimeZone, result.Error);
    }

    [Fact]
    public void Rejects_ids_longer_than_64_characters()
    {
        Assert.True(ClinicTimeZone.Create(new string('a', 65)).IsFailure);
    }

    [Fact]
    public void Today_uses_the_clinic_time_zone()
    {
        var kyiv = ClinicTimeZone.Default;

        // 23:30 UTC on 1 March is already 2 March in Kyiv (UTC+2 in winter).
        var today = kyiv.Today(new DateTime(2027, 3, 1, 23, 30, 0, DateTimeKind.Utc));

        Assert.Equal(new DateOnly(2027, 3, 2), today);
    }

    [Fact]
    public void Equal_ids_are_equal()
    {
        Assert.Equal(ClinicTimeZone.Create("Europe/Kyiv").Value, ClinicTimeZone.Default);
    }
}
