namespace DentalRag;

public class ClinicChunk
{
    public required string Id { get; init; }
    public required string ClinicId { get; init; }
    public required string FileName { get; init; }
    public required string Section { get; init; }
    public required string Category { get; init; }
    public required string Content { get; init; }
    public float[] ContentVector { get; set; } = Array.Empty<float>();
}
