using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.TenantMemberships;

public static class MembershipErrors
{
    public static readonly Error PermissionDenied = new(
        "Membership.PermissionDenied",
        "Your role in this clinic does not allow this action.",
        ErrorType.Forbidden);
}
