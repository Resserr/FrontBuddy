using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.TenantMemberships;

public sealed class TenantMembership : Entity
{
    private TenantMembership(
        Guid id,
        Guid tenantId,
        Guid userId,
        MembershipRole role,
        MembershipStatus status,
        DateTime createdOnUtc
    ) : base(id)
    {
        TenantId = tenantId;
        UserId = userId;
        Role = role;
        Status = status;
        CreatedOnUtc = createdOnUtc;
    }

    public Guid TenantId { get; private set; }

    public Guid UserId { get; private set; }

    public MembershipRole Role { get; private set; }

    public MembershipStatus Status { get; private set; }

    public DateTime CreatedOnUtc { get; private set; }

    public DateTime? UpdatedOnUtc { get; private set; }

    internal static TenantMembership Create(Guid tenantId, Guid userId, MembershipRole role, DateTime createdOnUtc)
    {
        return new TenantMembership(
            Guid.NewGuid(),
            tenantId,
            userId,
            role,
            MembershipStatus.Created,
            createdOnUtc
        );
    }

    internal void ChangeRole(MembershipRole role, DateTime utcNow)
    {
        Role = role;
        UpdatedOnUtc = utcNow;
    }

    internal void Activate(DateTime utcNow)
    {
        Status = MembershipStatus.Active;
        UpdatedOnUtc = utcNow;
    }

    internal void Deactivate(DateTime utcNow)
    {
        Status = MembershipStatus.Inactive;
        UpdatedOnUtc = utcNow;
    }
}
