namespace FrontBuddy.Application.Abstractions.Data;

public sealed class UniqueConstraintException(string message, Exception innerException)
    : Exception(message, innerException);
