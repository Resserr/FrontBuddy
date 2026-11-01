using FrontBuddy.Application.Abstractions.Data;
using FrontBuddy.Domain.TenantMemberships;
using FrontBuddy.Domain.Tenants;

namespace FrontBuddy.Api.Tests.TestSupport;

internal sealed class FakeUserMembershipReader : IUserMembershipReader
{
    private readonly List<(Guid UserId, MembershipView View)> _rows = [];

    public int Calls { get; private set; }

    public MembershipView Add(
        Guid userId,
        string tenantName,
        TenantStatus tenantStatus = TenantStatus.Active,
        MembershipStatus membershipStatus = MembershipStatus.Active,
        MembershipRole role = MembershipRole.Receptionist)
    {
        var view = new MembershipView(Guid.NewGuid(), tenantName, tenantStatus, membershipStatus, role);
        _rows.Add((userId, view));
        return view;
    }

    public Task<IReadOnlyList<MembershipView>> GetForUserAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        Calls++;
        return Task.FromResult<IReadOnlyList<MembershipView>>(_rows.Where(row => row.UserId == userId).Select(row => row.View).ToList());
    }

    public Task<MembershipView?> GetForUserAndTenantAsync(Guid userId, Guid tenantId, CancellationToken cancellationToken = default)
    {
        Calls++;
        return Task.FromResult(_rows.Where(row => row.UserId == userId && row.View.TenantId == tenantId).Select(row => row.View).SingleOrDefault());
    }
}
