using FrontBuddy.Application.Abstractions.Messaging;

namespace FrontBuddy.Application.Tenancy.ResolveClinicAccess;

public sealed record ResolveClinicAccessQuery(Guid UserId, Guid TenantId) : IQuery<ClinicAccessResponse>;
