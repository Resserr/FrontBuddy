using Microsoft.EntityFrameworkCore;

namespace FrontBuddy.Infrastructure.Persistence;

/// <summary>
/// SQL Server <c>rowversion</c> concurrency tokens, exposed to Application as opaque base64 strings.
/// </summary>
internal static class RowVersions
{
    public const string PropertyName = "RowVersion";

    public static string? Get(DbContext context, object entity)
    {
        var value = context.Entry(entity).Property(PropertyName).CurrentValue as byte[];
        return value is null || value.Length == 0 ? null : Convert.ToBase64String(value);
    }

    /// <summary>
    /// Makes the next UPDATE/DELETE of <paramref name="entity"/> match on <paramref name="version"/>, so a row
    /// changed by someone else since then fails with a concurrency exception.
    /// </summary>
    public static void Expect(DbContext context, object entity, string version)
    {
        var bytes = TryDecode(version) ?? [];
        context.Entry(entity).Property(PropertyName).OriginalValue = bytes;
    }

    private static byte[]? TryDecode(string version)
    {
        var buffer = new byte[version.Length];
        return Convert.TryFromBase64String(version, buffer, out var written) ? buffer[..written] : null;
    }
}
