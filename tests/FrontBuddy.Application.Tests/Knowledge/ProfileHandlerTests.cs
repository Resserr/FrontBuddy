using FrontBuddy.Application.Knowledge.GetProfile;
using FrontBuddy.Application.Knowledge.UpdateProfile;
using FrontBuddy.Application.Tests.TestSupport;
using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.Knowledge;
using MediatR;

namespace FrontBuddy.Application.Tests.Knowledge;

public sealed class ProfileHandlerTests
{
    private readonly TestApplication _app = new();
    private readonly ISender _sender;

    public ProfileHandlerTests()
    {
        _app.Knowledge.AddTenant(_app.Tenant.TenantId, "Dev Clinic Ternopil");
        _sender = _app.CreateSender();
    }

    private static UpdateProfileCommand ValidCommand(string? version = null, string clinicName = "Стоматологія Посмішка") => new(
        clinicName,
        "Тернопіль",
        "вул. Руська, 18, 2 поверх",
        "https://maps.app.goo.gl/x",
        "+380 352 52 14 70",
        "",
        "103",
        "Зателефонуйте нам зараз.",
        " ",
        version);

    private Task<Result<ProfileResponse>> SaveAsync(UpdateProfileCommand command) =>
        _sender.Send(command, TestContext.Current.CancellationToken);

    [Fact]
    public async Task Never_saved_profile_has_the_clinic_name_and_default_emergency_number()
    {
        var result = await _sender.Send(new GetProfileQuery(), TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.Equal("Dev Clinic Ternopil", result.Value.ClinicName);
        Assert.Equal("103", result.Value.EmergencyNumber);
        Assert.Null(result.Value.City);
        Assert.Null(result.Value.Version);
        Assert.Null(result.Value.UpdatedOnUtc);
    }

    [Fact]
    public async Task First_save_creates_the_profile_and_renames_the_clinic()
    {
        var result = await SaveAsync(ValidCommand());

        Assert.True(result.IsSuccess);
        Assert.Equal("Стоматологія Посмішка", result.Value.ClinicName);
        Assert.Equal("+380352521470", result.Value.ReceptionPhone);
        Assert.Null(result.Value.SecondPhone);
        Assert.Null(result.Value.PrivacyNoticeLink);
        Assert.NotNull(result.Value.Version);
        Assert.Equal(TestApplication.Now, result.Value.UpdatedOnUtc);
        Assert.Equal("Стоматологія Посмішка", _app.Knowledge.Tenants.Single().Name.Value);
        Assert.NotNull(_app.Knowledge.Profile(_app.Tenant.TenantId));
    }

    [Fact]
    public async Task Update_with_the_loaded_version_succeeds_and_changes_the_version()
    {
        var created = await SaveAsync(ValidCommand());

        var updated = await SaveAsync(ValidCommand(created.Value.Version) with { City = "Львів" });

        Assert.True(updated.IsSuccess);
        Assert.Equal("Львів", updated.Value.City);
        Assert.NotEqual(created.Value.Version, updated.Value.Version);
    }

    [Fact]
    public async Task Stale_version_is_a_conflict_and_keeps_the_other_editors_data()
    {
        var created = await SaveAsync(ValidCommand());
        await SaveAsync(ValidCommand(created.Value.Version) with { City = "Львів" });

        var stale = await SaveAsync(ValidCommand(created.Value.Version) with { City = "Київ" });

        Assert.Equal(KnowledgeErrors.VersionConflict, stale.Error);
        Assert.Equal("Львів", _app.Knowledge.Profile(_app.Tenant.TenantId)!.City.Value);
    }

    [Fact]
    public async Task Saving_without_a_version_when_a_profile_exists_is_a_conflict()
    {
        await SaveAsync(ValidCommand());

        var result = await SaveAsync(ValidCommand(version: null));

        Assert.Equal(KnowledgeErrors.VersionConflict, result.Error);
    }

    [Fact]
    public async Task Saving_with_a_version_when_no_profile_exists_is_a_conflict()
    {
        var result = await SaveAsync(ValidCommand(version: "v1"));

        Assert.Equal(KnowledgeErrors.VersionConflict, result.Error);
    }

    [Fact]
    public async Task A_concurrent_save_between_load_and_commit_is_a_conflict()
    {
        var created = await SaveAsync(ValidCommand());
        _app.Knowledge.BeforeNextCommit = () => _app.Knowledge.SimulateConcurrentProfileEdit(_app.Tenant.TenantId);

        var result = await SaveAsync(ValidCommand(created.Value.Version) with { City = "Київ" });

        Assert.Equal(KnowledgeErrors.VersionConflict, result.Error);
        Assert.Equal("Тернопіль", _app.Knowledge.Profile(_app.Tenant.TenantId)!.City.Value);
    }

    [Fact]
    public async Task A_concurrent_first_save_is_a_conflict()
    {
        var other = await SaveAsync(ValidCommand());
        var otherProfile = _app.Knowledge.Profile(_app.Tenant.TenantId)!;
        var app = new TestApplication { Tenant = { TenantId = _app.Tenant.TenantId } };
        app.Knowledge.AddTenant(app.Tenant.TenantId);
        app.Knowledge.BeforeNextCommit = () => app.Knowledge.SeedProfile(otherProfile);

        var result = await app.CreateSender().Send(ValidCommand(), TestContext.Current.CancellationToken);

        Assert.True(other.IsSuccess);
        Assert.Equal(KnowledgeErrors.VersionConflict, result.Error);
    }

    [Fact]
    public async Task Every_invalid_field_is_reported_at_once_and_nothing_is_saved()
    {
        var command = new UpdateProfileCommand(
            ClinicName: " ",
            City: new string('a', 101),
            Address: "",
            MapLink: "http://maps",
            ReceptionPhone: "0352 52",
            SecondPhone: "abc",
            EmergencyNumber: "1",
            UrgentMessage: null,
            PrivacyNoticeLink: "privacy",
            Version: null);

        var result = await SaveAsync(command);

        var error = Assert.IsType<ValidationError>(result.Error);
        Assert.Equal(
            [
                new FieldError("clinicName", "Field.Required"),
                new FieldError("city", "Field.TooLong"),
                new FieldError("address", "Field.Required"),
                new FieldError("mapLink", "Link.NotHttps"),
                new FieldError("receptionPhone", "Phone.Invalid"),
                new FieldError("secondPhone", "Phone.Invalid"),
                new FieldError("emergencyNumber", "EmergencyNumber.Invalid"),
                new FieldError("urgentMessage", "Field.Required"),
                new FieldError("privacyNoticeLink", "Link.Invalid"),
            ],
            error.Errors);
        Assert.Null(_app.Knowledge.Profile(_app.Tenant.TenantId));
        Assert.Equal("Dev Clinic Ternopil", _app.Knowledge.Tenants.Single().Name.Value);
    }

    [Fact]
    public async Task Clinic_name_over_100_characters_is_too_long()
    {
        var result = await SaveAsync(ValidCommand(clinicName: new string('a', 101)));

        var error = Assert.IsType<ValidationError>(result.Error);
        Assert.Equal([new FieldError("clinicName", "Field.TooLong")], error.Errors);
    }

    [Fact]
    public async Task Only_the_selected_clinic_is_read_and_changed()
    {
        var otherClinic = Guid.NewGuid();
        _app.Knowledge.AddTenant(otherClinic, "Other clinic");

        await SaveAsync(ValidCommand());

        Assert.Null(_app.Knowledge.Profile(otherClinic));
        Assert.Equal("Other clinic", _app.Knowledge.Tenants.Single(t => t.Id == otherClinic).Name.Value);
    }
}
