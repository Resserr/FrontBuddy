namespace FrontBuddy.Application.Abstractions.Data;

/// <summary>
/// A save found the row changed (or removed) since it was loaded: optimistic concurrency failed.
/// </summary>
public sealed class ConcurrencyConflictException(string message, Exception innerException)
    : Exception(message, innerException);
