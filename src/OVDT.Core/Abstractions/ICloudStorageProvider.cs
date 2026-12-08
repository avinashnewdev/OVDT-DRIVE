using OVDT.Core.Models;

namespace OVDT.Core.Abstractions;

/// <summary>
/// Provider boundary. Implementations must return at most <paramref name="count"/>
/// bytes beginning at <paramref name="offset"/> and must not silently return
/// bytes from a different remote object.
/// </summary>
public interface ICloudStorageProvider
{
    string ProviderName { get; }

    Task<IReadOnlyList<CloudFile>> ListFilesAsync(
        string? folderId,
        CancellationToken cancellationToken = default);

    Task<byte[]> ReadRangeAsync(
        string fileId,
        long offset,
        int count,
        CancellationToken cancellationToken = default);
}
