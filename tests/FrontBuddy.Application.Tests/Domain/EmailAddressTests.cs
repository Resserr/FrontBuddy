using FrontBuddy.Domain.Users;

namespace FrontBuddy.Application.Tests.Domain;

public sealed class EmailAddressTests
{
    [Fact]
    public void Create_trims_and_lower_cases()
    {
        var result = EmailAddress.Create(" Anna@Clinic.UA ");

        Assert.True(result.IsSuccess);
        Assert.Equal("anna@clinic.ua", result.Value.Value);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("not-an-email")]
    [InlineData("Anna <anna@clinic.ua>")]
    public void Create_rejects_invalid_values(string? value)
    {
        var result = EmailAddress.Create(value);

        Assert.Equal(UserErrors.InvalidEmail, result.Error);
    }

    [Fact]
    public void Create_rejects_addresses_longer_than_254_characters()
    {
        var value = new string('a', 245) + "@clinic.ua";

        Assert.Equal(255, value.Length);
        Assert.True(EmailAddress.Create(value).IsFailure);
    }

    [Fact]
    public void Equal_addresses_are_equal()
    {
        Assert.Equal(EmailAddress.Create("anna@clinic.ua").Value, EmailAddress.Create("ANNA@clinic.ua").Value);
    }
}
