using FrontBuddy.Application.Abstractions.Messaging;
using FrontBuddy.Application.Abstractions.Tenancy;
using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.OpeningHours;
using FrontBuddy.Domain.Tenants;

namespace FrontBuddy.Application.Knowledge.GetOpeningHours;

internal sealed class GetOpeningHoursQueryHandler(
    ITenantContext tenantContext,
    ITenantRepository tenantRepository,
    IWeeklyScheduleRepository weeklyRepository,
    IScheduleExceptionRepository exceptionRepository,
    TimeProvider timeProvider)
    : IQueryHandler<GetOpeningHoursQuery, OpeningHoursResponse>
{
    private const int ExceptionHistoryMonths = 12;

    public async Task<Result<OpeningHoursResponse>> Handle(GetOpeningHoursQuery request, CancellationToken cancellationToken)
    {
        var tenant = await tenantRepository.GetByIdAsync(tenantContext.TenantId, cancellationToken);
        if (tenant is null)
        {
            return TenantErrors.ClinicNotAccessible;
        }

        var weekly = await weeklyRepository.GetAsync(cancellationToken);

        // Recent past exceptions stay visible on the calendar; older ones are not returned (research R10).
        var today = tenant.TimeZone.Today(timeProvider.GetUtcNow().UtcDateTime);
        var exceptions = await exceptionRepository.ListFromAsync(today.AddMonths(-ExceptionHistoryMonths), cancellationToken);

        return new OpeningHoursResponse(
            tenant.TimeZone.Value,
            weekly is null ? null : HoursMapping.ToResponse(weekly, weeklyRepository.GetVersion(weekly)),
            exceptions.Select(exception => HoursMapping.ToResponse(exception, exceptionRepository.GetVersion(exception))).ToList());
    }
}
