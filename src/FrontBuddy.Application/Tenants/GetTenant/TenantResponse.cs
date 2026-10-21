namespace FrontBuddy.Application.Tenants.GetTenant;

public sealed record class TenantResponse(
    Guid Id,
    string Name,
    string Status,
    DateTime CreatedOnUtc,
    DateTime? UpdatedOnUtc
);
