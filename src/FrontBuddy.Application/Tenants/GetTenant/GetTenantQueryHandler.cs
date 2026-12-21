using FrontBuddy.Application.Abstractions.Messaging;
using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.Tenants;

namespace FrontBuddy.Application.Tenants.GetTenant;

internal sealed class GetTenantQueryHandler(ITenantRepository tenantRepository) : IQueryHandler<GetTenantQuery, TenantResponse>
{
    private readonly ITenantRepository _tenantRepository = tenantRepository;
    
    public async Task<Result<TenantResponse>> Handle(GetTenantQuery request, CancellationToken cancellationToken)
    {
        var tenant = await _tenantRepository.GetByIdAsync(request.TenantId, cancellationToken);

        var tenantResponse = MapToResponse(tenant);

        return tenantResponse;
    }

    private TenantResponse? MapToResponse(Tenant? tenant)
    {
        if(tenant is null) return default;

        return new TenantResponse(
            tenant.Id,
            tenant.Name.Value,
            tenant.Status.ToString(),
            tenant.CreatedOnUtc,
            tenant.UpdatedOnUtc
        );
    }
}
