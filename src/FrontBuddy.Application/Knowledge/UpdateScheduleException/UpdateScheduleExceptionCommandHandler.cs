using FrontBuddy.Application.Abstractions.Data;
using FrontBuddy.Application.Abstractions.Messaging;
using FrontBuddy.Application.Abstractions.Tenancy;
using FrontBuddy.Application.Knowledge.CreateScheduleException;
using FrontBuddy.Application.Knowledge.GetOpeningHours;
using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.Knowledge;
using FrontBuddy.Domain.OpeningHours;
using FrontBuddy.Domain.Tenants;

namespace FrontBuddy.Application.Knowledge.UpdateScheduleException;

internal sealed class UpdateScheduleExceptionCommandHandler(
    ITenantContext tenantContext,
    ITenantRepository tenantRepository,
    IScheduleExceptionRepository exceptionRepository,
    IUnitOfWork unitOfWork,
    TimeProvider timeProvider)
    : ICommandHandler<UpdateScheduleExceptionCommand, ScheduleExceptionResponse>
{
    public async Task<Result<ScheduleExceptionResponse>> Handle(UpdateScheduleExceptionCommand request, CancellationToken cancellationToken)
    {
        var input = ScheduleExceptionInput.Parse(request.Date, request.Name, request.Closed, request.Intervals);
        if (input.IsFailure)
        {
            return input.Error;
        }

        var exception = await exceptionRepository.GetAsync(request.Id, cancellationToken);
        if (exception is null)
        {
            return ScheduleExceptionErrors.NotFound;
        }

        if (request.Version is null || request.Version != exceptionRepository.GetVersion(exception))
        {
            return KnowledgeErrors.VersionConflict;
        }

        var today = await new ClinicToday(tenantContext, tenantRepository, timeProvider).GetAsync(cancellationToken);
        if (today.IsFailure)
        {
            return today.Error;
        }

        if (input.Value.Date != exception.Date
            && await exceptionRepository.ExistsOnDateAsync(input.Value.Date, exception.Id, cancellationToken))
        {
            return ScheduleExceptionErrors.DuplicateDate;
        }

        exceptionRepository.ExpectVersion(exception, request.Version);
        var updated = exception.Update(
            input.Value.Date,
            input.Value.Name,
            input.Value.Hours,
            today.Value,
            timeProvider.GetUtcNow().UtcDateTime);
        if (updated.IsFailure)
        {
            return CreateScheduleExceptionCommandHandler.OnDateField(updated.Error);
        }

        try
        {
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
        catch (ConcurrencyConflictException)
        {
            return KnowledgeErrors.VersionConflict;
        }
        catch (UniqueConstraintException)
        {
            return ScheduleExceptionErrors.DuplicateDate;
        }

        return HoursMapping.ToResponse(exception, exceptionRepository.GetVersion(exception));
    }
}
