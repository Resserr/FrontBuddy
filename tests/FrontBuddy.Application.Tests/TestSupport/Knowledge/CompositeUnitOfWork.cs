using FrontBuddy.Application.Abstractions.Data;

namespace FrontBuddy.TestSupport.Knowledge;

/// <summary>Saves several in-memory stores as one unit of work.</summary>
internal sealed class CompositeUnitOfWork(params IUnitOfWork[] parts) : IUnitOfWork
{
    public async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        var total = 0;
        foreach (var part in parts)
        {
            total += await part.SaveChangesAsync(cancellationToken);
        }

        return total;
    }
}
