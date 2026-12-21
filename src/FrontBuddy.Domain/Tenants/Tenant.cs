using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.TenantMemberships;

namespace FrontBuddy.Domain.Tenants;

public sealed class Tenant : Entity
{
    private readonly List<TenantMembership> _members = [];

    private Tenant(
        Guid id,
        Name name,
        TenantStatus status,
        DateTime createdOnUtc)
        : base(id)
    {
        Name = name;
        Status = status;
        CreatedOnUtc = createdOnUtc;
    }

    public Name Name { get; private set; }

    public TenantStatus Status { get; private set; }

    public DateTime CreatedOnUtc { get; private set; }

    public DateTime? UpdatedOnUtc { get; private set; }

    public IReadOnlyCollection<TenantMembership> Members => _members.AsReadOnly();

    public static Tenant Create(Name name, DateTime createdOnUtc)
    {
        return Create(Guid.NewGuid(), name, createdOnUtc);
    }

    public static Tenant Create(Guid id, Name name, DateTime createdOnUtc)
    {
        return new Tenant(id, name, TenantStatus.Active, createdOnUtc);
    }

    public void BeginOnboarding(DateTime utcNow)
    {
        Status = TenantStatus.InProgress;
        UpdatedOnUtc = utcNow;
    }

    public Result AddMember(Guid userId, MembershipRole role, DateTime createdOnUtc)
    {
        if (_members.Any(member => member.UserId == userId))
        {
            return TenantErrors.MemberAlreadyExists;
        }

        var member = TenantMembership.Create(
            Id,
            userId,
            role,
            createdOnUtc
        );

        _members.Add(member);

        return Result.Success();
    }

    public Result ActivateMember(Guid userId, DateTime utcNow)
    {
        var member = _members.SingleOrDefault(member => member.UserId == userId);

        if (member is null)
        {
            return TenantErrors.MemberNotFound;
        }

        member.Activate(utcNow);

        return Result.Success();
    }

    public Result DeactivateMember(Guid userId, DateTime utcNow)
    {
        var member = _members.SingleOrDefault(member => member.UserId == userId);

        if (member is null)
        {
            return TenantErrors.MemberNotFound;
        }

        member.Deactivate(utcNow);

        return Result.Success();
    }
}
