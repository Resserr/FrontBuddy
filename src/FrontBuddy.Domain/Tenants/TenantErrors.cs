using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.Tenants;

public static class TenantErrors
{
    public static readonly Error MemberAlreadyExists = new(
        "Tenant.Membership",
        "The user is already a member of this tenant",
        ErrorType.Conflict);

    public static readonly Error MemberNotFound = new(
        "Tenant.MemberNotFound",
        "The user is not a member of this tenant",
        ErrorType.NotFound);

    public static readonly Error ClinicNotAccessible = new(
        "Tenant.ClinicNotAccessible",
        "The selected clinic is not accessible.",
        ErrorType.Forbidden);

    public static readonly Error ClinicHeaderInvalid = new(
        "Tenant.ClinicHeaderInvalid",
        "The X-Clinic-Id header is missing or invalid.",
        ErrorType.Validation);

    public static readonly Error InvalidName = new(
        "Tenant.InvalidName",
        "The clinic name is empty or too long.",
        ErrorType.Validation);

    public static readonly Error InvalidTimeZone = new(
        "Tenant.InvalidTimeZone",
        "The time zone is not a known IANA time zone.",
        ErrorType.Validation);
}
