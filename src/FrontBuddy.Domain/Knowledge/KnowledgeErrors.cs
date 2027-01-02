using FrontBuddy.Domain.Abstractions;

namespace FrontBuddy.Domain.Knowledge;

public static class KnowledgeErrors
{
    public static readonly Error VersionConflict = new(
        "Knowledge.VersionConflict",
        "Someone else changed this data since it was loaded.",
        ErrorType.Conflict);
}
