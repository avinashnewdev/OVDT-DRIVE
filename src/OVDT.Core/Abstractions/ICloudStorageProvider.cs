using OVDT.Core.Models;

namespace OVDT.Core.Abstractions;

public interface ICloudStorageProvider
{
    string ProviderName { get; }
    Task<IReadOnlyList<CloudFile>> ListFilesAsync(string? folderId, CancellationToken cancellationToken = default);
    Task<byte[]> ReadRangeAsync(string fileId, long offset, int count, CancellationToken cancellationToken = default);
}
