using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.Tenants;

public static class TenantErrors
{
    public static Error MemberAlreadyExists = new(
        "Tenant.Membership",
        "The user is already a member of this tenant");

}