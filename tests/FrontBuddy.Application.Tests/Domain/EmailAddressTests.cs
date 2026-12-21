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
    public void Create_accepts_an_address_that_fills_the_column()
    {
        var value = new string('a', EmailAddress.MaximumLength - 10) + "@clinic.ua";

        Assert.Equal(200, value.Length);
        Assert.True(EmailAddress.Create(value).IsSuccess);
    }

    [Fact]
    public void Create_rejects_addresses_longer_than_the_column()
    {
        var value = new string('a', EmailAddress.MaximumLength - 9) + "@clinic.ua";

        Assert.Equal(201, value.Length);
        Assert.Equal(UserErrors.InvalidEmail, EmailAddress.Create(value).Error);
    }

    [Fact]
    public void Equal_addresses_are_equal()
    {
        Assert.Equal(EmailAddress.Create("anna@clinic.ua").Value, EmailAddress.Create("ANNA@clinic.ua").Value);
    }
}
