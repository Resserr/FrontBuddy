using FrontBuddy.Application.Abstractions.Data;
using FrontBuddy.Application.Abstractions.Messaging;
using FrontBuddy.Application.Abstractions.Tenancy;
using FrontBuddy.Application.Knowledge.GetProfile;
using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.ClinicProfiles;
using FrontBuddy.Domain.Knowledge;
using FrontBuddy.Domain.Tenants;
using Microsoft.Extensions.Logging;

namespace FrontBuddy.Application.Knowledge.UpdateProfile;

internal sealed class UpdateProfileCommandHandler(
    ITenantContext tenantContext,
    ITenantRepository tenantRepository,
    IClinicProfileRepository profileRepository,
    IUnitOfWork unitOfWork,
    TimeProvider timeProvider,
    ILogger<UpdateProfileCommandHandler> logger)
    : ICommandHandler<UpdateProfileCommand, ProfileResponse>
{
    public async Task<Result<ProfileResponse>> Handle(UpdateProfileCommand request, CancellationToken cancellationToken)
    {
        var errors = new ValidationErrorBuilder();
        var clinicName = ParseClinicName(errors, request.ClinicName);
        var city = errors.Collect("city", City.Create(request.City));
        var address = errors.Collect("address", Address.Create(request.Address));
        var mapLink = errors.CollectOptional("mapLink", request.MapLink, HttpsUrl.Create);
        var receptionPhone = errors.Collect("receptionPhone", PhoneNumber.Create(request.ReceptionPhone));
        var secondPhone = errors.CollectOptional("secondPhone", request.SecondPhone, PhoneNumber.Create);
        var emergencyNumber = errors.Collect("emergencyNumber", EmergencyNumber.Create(request.EmergencyNumber));
        var urgentMessage = errors.Collect("urgentMessage", UrgentMessage.Create(request.UrgentMessage));
        var privacyLink = errors.CollectOptional("privacyNoticeLink", request.PrivacyNoticeLink, HttpsUrl.Create);

        if (errors.HasErrors)
        {
            return errors.Build();
        }

        var details = new ProfileDetails(
            city!, address!, mapLink, receptionPhone!, secondPhone, emergencyNumber!, urgentMessage!, privacyLink);

        var tenant = await tenantRepository.GetByIdAsync(tenantContext.TenantId, cancellationToken);
        if (tenant is null)
        {
            return TenantErrors.ClinicNotAccessible;
        }

        var utcNow = timeProvider.GetUtcNow().UtcDateTime;
        var profile = await profileRepository.GetAsync(cancellationToken);

        if (profile is null)
        {
            if (request.Version is not null)
            {
                return KnowledgeErrors.VersionConflict;
            }

            profile = ClinicProfile.Create(tenant.Id, details, utcNow);
            profileRepository.Add(profile);
        }
        else
        {
            if (request.Version is null || request.Version != profileRepository.GetVersion(profile))
            {
                return KnowledgeErrors.VersionConflict;
            }

            profileRepository.ExpectVersion(profile, request.Version);
            profile.Update(details, utcNow);
        }

        tenant.Rename(clinicName!, utcNow);

        try
        {
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
        catch (Exception exception) when (exception is ConcurrencyConflictException or UniqueConstraintException)
        {
            logger.LogInformation("Profile save for tenant {TenantId} lost a concurrent edit", tenant.Id);
            return KnowledgeErrors.VersionConflict;
        }

        return ProfileMapping.ToResponse(tenant, profile, profileRepository.GetVersion(profile));
    }

    /// <summary>The clinic name is the tenant's <see cref="Name"/>; reported with the shared text codes.</summary>
    private static Name? ParseClinicName(ValidationErrorBuilder errors, string? value)
    {
        var text = errors.Collect("clinicName", TextRules.Required(value, Name.MaximumLength));
        return text is null ? null : errors.Collect("clinicName", Name.Create(text));
    }
}
