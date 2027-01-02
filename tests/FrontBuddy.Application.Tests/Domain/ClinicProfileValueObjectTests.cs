using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.ClinicProfiles;

namespace FrontBuddy.Application.Tests.Domain;

public sealed class ClinicProfileValueObjectTests
{
    [Theory]
    [InlineData(100)]
    [InlineData(1)]
    public void City_accepts_up_to_100_characters(int length)
    {
        Assert.True(City.Create(new string('a', length)).IsSuccess);
    }

    [Fact]
    public void Texts_are_trimmed()
    {
        Assert.Equal("Тернопіль", City.Create("  Тернопіль ").Value.Value);
        Assert.Equal("вул. Руська, 18", Address.Create(" вул. Руська, 18 ").Value.Value);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Empty_text_is_required(string? value)
    {
        Assert.Equal(TextRules.RequiredError, City.Create(value).Error);
        Assert.Equal(TextRules.RequiredError, Address.Create(value).Error);
        Assert.Equal(TextRules.RequiredError, UrgentMessage.Create(value).Error);
    }

    [Fact]
    public void Texts_over_their_limit_are_too_long()
    {
        Assert.Equal(TextRules.TooLongError, City.Create(new string('a', 101)).Error);
        Assert.True(Address.Create(new string('a', 300)).IsSuccess);
        Assert.Equal(TextRules.TooLongError, Address.Create(new string('a', 301)).Error);
        Assert.True(UrgentMessage.Create(new string('a', 1000)).IsSuccess);
        Assert.Equal(TextRules.TooLongError, UrgentMessage.Create(new string('a', 1001)).Error);
    }

    [Theory]
    [InlineData("+380 (352) 52-14-70", "+380352521470")]
    [InlineData("+380 67 352 14 70", "+380673521470")]
    [InlineData("+48.22.123.45.67", "+48221234567")]
    public void Phone_is_normalised_to_e164(string input, string expected)
    {
        Assert.Equal(expected, PhoneNumber.Create(input).Value.Value);
    }

    [Theory]
    [InlineData("0352521470")]
    [InlineData("+0352521470")]
    [InlineData("+380 abc")]
    [InlineData("+1234567")]
    [InlineData("+1234567890123456")]
    public void Phone_without_a_valid_country_code_is_invalid(string input)
    {
        Assert.Equal(ClinicProfileErrors.PhoneInvalid, PhoneNumber.Create(input).Error);
    }

    [Fact]
    public void Empty_phone_is_required()
    {
        Assert.Equal(TextRules.RequiredError, PhoneNumber.Create(" ").Error);
    }

    [Theory]
    [InlineData("103")]
    [InlineData("112")]
    [InlineData("10")]
    [InlineData("123456")]
    public void Emergency_number_accepts_2_to_6_digits(string input)
    {
        Assert.Equal(input, EmergencyNumber.Create(input).Value.Value);
    }

    [Theory]
    [InlineData("1")]
    [InlineData("1234567")]
    [InlineData("1O3")]
    [InlineData("+103")]
    public void Emergency_number_rejects_other_values(string input)
    {
        Assert.Equal(ClinicProfileErrors.EmergencyNumberInvalid, EmergencyNumber.Create(input).Error);
    }

    [Fact]
    public void Https_links_are_accepted()
    {
        Assert.Equal("https://maps.app.goo.gl/x", HttpsUrl.Create(" https://maps.app.goo.gl/x ").Value.Value);
    }

    [Fact]
    public void Http_links_are_not_https()
    {
        Assert.Equal(ClinicProfileErrors.LinkNotHttps, HttpsUrl.Create("http://x.ua").Error);
    }

    [Theory]
    [InlineData("not a url")]
    [InlineData("posmishka.ua/privacy")]
    [InlineData("https://")]
    public void Other_text_is_not_a_link(string input)
    {
        Assert.Equal(ClinicProfileErrors.LinkInvalid, HttpsUrl.Create(input).Error);
    }

    [Fact]
    public void Links_longer_than_2000_characters_are_too_long()
    {
        var url = "https://x.ua/" + new string('a', 2000);

        Assert.Equal(TextRules.TooLongError, HttpsUrl.Create(url).Error);
    }
}
