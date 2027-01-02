using FrontBuddy.Application.Abstractions.Data;
using FrontBuddy.Application.Abstractions.Messaging;
using FrontBuddy.Application.Abstractions.Tenancy;
using FrontBuddy.Application.Knowledge.GetOpeningHours;
using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.Knowledge;
using FrontBuddy.Domain.OpeningHours;
using Microsoft.Extensions.Logging;

namespace FrontBuddy.Application.Knowledge.UpdateWeeklySchedule;

internal sealed class UpdateWeeklyScheduleCommandHandler(
    ITenantContext tenantContext,
    IWeeklyScheduleRepository weeklyRepository,
    IUnitOfWork unitOfWork,
    TimeProvider timeProvider,
    ILogger<UpdateWeeklyScheduleCommandHandler> logger)
    : ICommandHandler<UpdateWeeklyScheduleCommand, WeeklyScheduleResponse>
{
    public async Task<Result<WeeklyScheduleResponse>> Handle(UpdateWeeklyScheduleCommand request, CancellationToken cancellationToken)
    {
        var errors = new ValidationErrorBuilder();
        var days = new List<DaySchedule>();
        var inputs = request.Days ?? [];

        for (var index = 0; index < inputs.Count; index++)
        {
            var input = inputs[index];
            var day = HoursMapping.ParseDay(input.Day);
            var hours = HoursMapping.Collect(errors, $"days[{index}]", input.Closed, input.Intervals);
            if (day is not null && hours is not null)
            {
                days.Add(new DaySchedule(day.Value, hours));
            }
        }

        var distinctDays = inputs.Select(input => HoursMapping.ParseDay(input.Day)).Where(day => day is not null).Distinct().Count();
        if (inputs.Count != WeeklySchedule.DayOrder.Count || distinctDays != WeeklySchedule.DayOrder.Count)
        {
            errors.Add("days", OpeningHoursErrors.DaysIncomplete);
        }

        if (errors.HasErrors)
        {
            return errors.Build();
        }

        var utcNow = timeProvider.GetUtcNow().UtcDateTime;
        var schedule = await weeklyRepository.GetAsync(cancellationToken);

        if (schedule is null)
        {
            if (request.Version is not null)
            {
                return KnowledgeErrors.VersionConflict;
            }

            var created = WeeklySchedule.Create(tenantContext.TenantId, days, utcNow);
            if (created.IsFailure)
            {
                return created.Error;
            }

            schedule = created.Value;
            weeklyRepository.Add(schedule);
        }
        else
        {
            if (request.Version is null || request.Version != weeklyRepository.GetVersion(schedule))
            {
                return KnowledgeErrors.VersionConflict;
            }

            weeklyRepository.ExpectVersion(schedule, request.Version);
            var replaced = schedule.Replace(days, utcNow);
            if (replaced.IsFailure)
            {
                return replaced.Error;
            }
        }

        try
        {
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
        catch (Exception exception) when (exception is ConcurrencyConflictException or UniqueConstraintException)
        {
            logger.LogInformation("Weekly schedule save for tenant {TenantId} lost a concurrent edit", tenantContext.TenantId);
            return KnowledgeErrors.VersionConflict;
        }

        return HoursMapping.ToResponse(schedule, weeklyRepository.GetVersion(schedule));
    }
}
