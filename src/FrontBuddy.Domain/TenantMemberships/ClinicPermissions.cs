namespace FrontBuddy.Domain.TenantMemberships;

public enum ClinicPermission
{
    /// <summary>Edit clinic knowledge: profile, hours and later services, dentists, FAQ, policies, documents.</summary>
    ManageKnowledge = 1,
}

/// <summary>The permission matrix from docs/product.md, for the capabilities checked so far.</summary>
public static class ClinicPermissions
{
    public static bool IsAllowed(ClinicPermission permission, MembershipRole role) => permission switch
    {
        ClinicPermission.ManageKnowledge => role is MembershipRole.Owner or MembershipRole.Administrator,
        _ => false,
    };
}
