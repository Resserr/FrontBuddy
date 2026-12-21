using FrontBuddy.Application.Abstractions.Messaging;

namespace FrontBuddy.Application.Tenants.GetTenant;

public record class GetTenantQuery(Guid TenantId) : IQuery<TenantResponse>;