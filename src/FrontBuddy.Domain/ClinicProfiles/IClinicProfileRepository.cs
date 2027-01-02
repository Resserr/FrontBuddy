namespace FrontBuddy.Domain.ClinicProfiles;

/// <summary>
/// The selected clinic's profile. Implementations scope every call to the current tenant.
/// Versions are opaque concurrency tokens (changed by every save).
/// </summary>
public interface IClinicProfileRepository
{
    Task<ClinicProfile?> GetAsync(CancellationToken cancellationToken = default);

    void Add(ClinicProfile profile);

    string? GetVersion(ClinicProfile profile);

    /// <summary>The next save fails with a concurrency conflict unless the stored version still equals <paramref name="version"/>.</summary>
    void ExpectVersion(ClinicProfile profile, string version);
}
