using FrontBuddy.Application.Abstractions.Data;
using FrontBuddy.Application.Abstractions.Messaging;
using FrontBuddy.Application.Abstractions.Tenancy;
using FrontBuddy.Application.Knowledge.GetOpeningHours;
using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.OpeningHours;
using FrontBuddy.Domain.Tenants;

namespace FrontBuddy.Application.Knowledge.CreateScheduleException;

internal sealed class CreateScheduleExceptionCommandHandler(
    ITenantContext tenantContext,
    ITenantRepository tenantRepository,
    IScheduleExceptionRepository exceptionRepository,
    IUnitOfWork unitOfWork,
    TimeProvider timeProvider)
    : ICommandHandler<CreateScheduleExceptionCommand, ScheduleExceptionResponse>
{
    public async Task<Result<ScheduleExceptionResponse>> Handle(CreateScheduleExceptionCommand request, CancellationToken cancellationToken)
    {
        var input = ScheduleExceptionInput.Parse(request.Date, request.Name, request.Closed, request.Intervals);
        if (input.IsFailure)
        {
            return input.Error;
        }

        var today = await new ClinicToday(tenantContext, tenantRepository, timeProvider).GetAsync(cancellationToken);
        if (today.IsFailure)
        {
            return today.Error;
        }

        var created = ScheduleException.Create(
            tenantContext.TenantId,
            input.Value.Date,
            input.Value.Name,
            input.Value.Hours,
            today.Value,
            timeProvider.GetUtcNow().UtcDateTime);
        if (created.IsFailure)
        {
            return OnDateField(created.Error);
        }

        if (await exceptionRepository.ExistsOnDateAsync(input.Value.Date, exceptId: null, cancellationToken))
        {
            return ScheduleExceptionErrors.DuplicateDate;
        }

        exceptionRepository.Add(created.Value);

        try
        {
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
        catch (UniqueConstraintException)
        {
            return ScheduleExceptionErrors.DuplicateDate;
        }

        return HoursMapping.ToResponse(created.Value, exceptionRepository.GetVersion(created.Value));
    }

    /// <summary>Date rules from the domain are reported on the <c>date</c> field.</summary>
    internal static Error OnDateField(Error error) =>
        error.Type == ErrorType.Validation ? new ValidationError([new FieldError("date", error.Code)]) : error;
}
