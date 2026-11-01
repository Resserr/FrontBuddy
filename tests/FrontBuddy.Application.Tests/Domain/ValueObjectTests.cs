using FrontBuddy.Domain.Tenants;
using FrontBuddy.Domain.Users;

namespace FrontBuddy.Application.Tests.Domain;

public sealed class ValueObjectTests
{
    [Fact]
    public void DisplayName_is_trimmed()
    {
        Assert.Equal("Anna K.", DisplayName.Create("  Anna K. ").Value.Value);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void DisplayName_rejects_blank_values(string? value)
    {
        Assert.Equal(UserErrors.InvalidDisplayName, DisplayName.Create(value).Error);
    }

    [Fact]
    public void DisplayName_accepts_the_maximum_length_and_rejects_longer()
    {
        Assert.True(DisplayName.Create(new string('a', DisplayName.MaximumLength)).IsSuccess);
        Assert.Equal(UserErrors.InvalidDisplayName, DisplayName.Create(new string('a', DisplayName.MaximumLength + 1)).Error);
    }

    [Theory]
    [InlineData(null, "subject")]
    [InlineData(" ", "subject")]
    [InlineData("https://issuer.test", null)]
    [InlineData("https://issuer.test", "")]
    public void ExternalIdentity_rejects_blank_parts(string? issuer, string? subject)
    {
        Assert.Equal(UserErrors.InvalidExternalIdentity, ExternalIdentity.Create(issuer, subject).Error);
    }

    [Fact]
    public void ExternalIdentity_rejects_over_long_parts()
    {
        Assert.True(ExternalIdentity.Create(new string('i', ExternalIdentity.IssuerMaximumLength), new string('s', ExternalIdentity.UserIdMaximumLength)).IsSuccess);
        Assert.True(ExternalIdentity.Create(new string('i', ExternalIdentity.IssuerMaximumLength + 1), "subject").IsFailure);
        Assert.True(ExternalIdentity.Create("https://issuer.test", new string('s', ExternalIdentity.UserIdMaximumLength + 1)).IsFailure);
    }

    [Fact]
    public void ExternalIdentity_compares_by_value()
    {
        Assert.Equal(ExternalIdentity.Create("https://issuer.test", "subject").Value, ExternalIdentity.Create("https://issuer.test", "subject").Value);
        Assert.NotEqual(ExternalIdentity.Create("https://issuer.test", "subject").Value, ExternalIdentity.Create("https://other.test", "subject").Value);
    }

    [Fact]
    public void Name_is_trimmed()
    {
        Assert.Equal("Clinic", Name.Create(" Clinic ").Value.Value);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("  ")]
    public void Name_rejects_blank_values(string? value)
    {
        Assert.Equal(TenantErrors.InvalidName, Name.Create(value).Error);
    }

    [Fact]
    public void Name_accepts_the_maximum_length_and_rejects_longer()
    {
        Assert.True(Name.Create(new string('a', Name.MaximumLength)).IsSuccess);
        Assert.Equal(TenantErrors.InvalidName, Name.Create(new string('a', Name.MaximumLength + 1)).Error);
    }
}
