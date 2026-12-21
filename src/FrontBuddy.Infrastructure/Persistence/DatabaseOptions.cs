using System.ComponentModel.DataAnnotations;

namespace FrontBuddy.Infrastructure.Persistence;

public sealed class DatabaseOptions
{
    public const string SectionName = "Database";
    [Required]
    public string ConnectionString { get; set; } = default!;
}
