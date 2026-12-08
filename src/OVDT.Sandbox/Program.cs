using OVDT.Core.Abstractions;
using OVDT.Core.Caching;
using OVDT.Core.Models;
using OVDT.Core.Streaming;

var payload = System.Text.Encoding.UTF8.GetBytes(
    "OVDT-DRIVE range-streaming proof. The stream fetches only blocks requested by the reader.");
var provider = new DemoProvider(payload);
var file = new CloudFile("demo-object-01", "demo.txt", payload.Length, DateTimeOffset.UtcNow, "text/plain");
var cache = new BoundedRangeCache(1024 * 1024);

using var stream = new CloudFileStream(provider, file, cache, blockSize: 4096);
var buffer = new byte[24];
var read = await stream.ReadAsync(buffer);
Console.WriteLine(System.Text.Encoding.UTF8.GetString(buffer, 0, read));
Console.WriteLine($"Provider range requests: {provider.RangeRequests}");
Console.WriteLine($"Cache memory used: {cache.UsedBytes} bytes");
Console.WriteLine("This sandbox uses sample data only; no Telegram credentials or network calls.");

sealed class DemoProvider(byte[] content) : ICloudStorageProvider
{
    public string ProviderName => "demo";

    public Task<IReadOnlyList<CloudFile>> ListFilesAsync(string? folderId, CancellationToken cancellationToken = default)
        => Task.FromResult<IReadOnlyList<CloudFile>>(
            [new CloudFile("demo-object-01", "demo.txt", content.LongLength)]);

    public int RangeRequests { get; private set; }

    public Task<byte[]> ReadRangeAsync(string fileId, long offset, int count, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        if (fileId != "demo-object-01") throw new FileNotFoundException("Unknown demo object.");
        if (offset < 0 || count < 0 || offset > content.LongLength - count)
            throw new ArgumentOutOfRangeException(nameof(offset));
        RangeRequests++;
        return Task.FromResult(content.AsSpan((int)offset, count).ToArray());
    }
}
