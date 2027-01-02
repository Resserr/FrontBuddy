using FrontBuddy.Application.Abstractions.Data;
using FrontBuddy.Application.Abstractions.Messaging;
using FrontBuddy.Domain.Abstractions;
using FrontBuddy.Domain.Knowledge;
using FrontBuddy.Domain.OpeningHours;

namespace FrontBuddy.Application.Knowledge.DeleteScheduleException;

internal sealed class DeleteScheduleExceptionCommandHandler(
    IScheduleExceptionRepository exceptionRepository,
    IUnitOfWork unitOfWork)
    : ICommandHandler<DeleteScheduleExceptionCommand>
{
    public async Task<Result> Handle(DeleteScheduleExceptionCommand request, CancellationToken cancellationToken)
    {
        var exception = await exceptionRepository.GetAsync(request.Id, cancellationToken);
        if (exception is null)
        {
            return ScheduleExceptionErrors.NotFound;
        }

        if (request.Version is null || request.Version != exceptionRepository.GetVersion(exception))
        {
            return KnowledgeErrors.VersionConflict;
        }

        exceptionRepository.ExpectVersion(exception, request.Version);
        exceptionRepository.Remove(exception);

        try
        {
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
        catch (ConcurrencyConflictException)
        {
            return KnowledgeErrors.VersionConflict;
        }

        return Result.Success();
    }
}
