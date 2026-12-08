using OVDT.Core.Abstractions;
using OVDT.Core.Caching;
using OVDT.Core.Models;
using OVDT.Core.Streaming;

var payload = Enumerable.Range(0, 9_000).Select(index => (byte)(index % 251)).ToArray();
var provider = new DemoProvider(payload);
var file = new CloudFile("demo-object-01", "demo.txt", payload.Length, DateTimeOffset.UtcNow, "text/plain");
var cache = new BoundedRangeCache(8 * 1024);
using var stream = new CloudFileStream(provider, file, cache, blockSize: 4 * 1024);

async Task VerifyBlock(long position)
{
    stream.Position = position;
    var buffer = new byte[24];
    var read = await stream.ReadAsync(buffer);
    if (read != buffer.Length || !buffer.SequenceEqual(payload.AsSpan((int)position, buffer.Length).ToArray()))
        throw new InvalidOperationException($"Unexpected data returned at offset {position}.");
}

await VerifyBlock(0);
await VerifyBlock(0);
await VerifyBlock(4_096);
await VerifyBlock(8_192);
if (provider.RangeRequests != 3)
    throw new InvalidOperationException($"Expected 3 provider range requests, got {provider.RangeRequests}.");
if (cache.UsedBytes > cache.CapacityBytes)
    throw new InvalidOperationException("The range cache exceeded its configured memory limit.");

await VerifyBlock(0);
if (provider.RangeRequests != 4)
    throw new InvalidOperationException($"Expected an evicted block to be fetched again; got {provider.RangeRequests} requests.");

Console.WriteLine("PASS: range reads return the requested bytes.");
Console.WriteLine("PASS: repeated reads reuse cached blocks.");
Console.WriteLine("PASS: least-recently-used blocks are evicted at the configured capacity.");
Console.WriteLine($"Provider range requests: {provider.RangeRequests}");
Console.WriteLine($"Cache memory used: {cache.UsedBytes}/{cache.CapacityBytes} bytes");
Console.WriteLine("This sandbox uses sample data only; no Telegram credentials or network calls.");

sealed class DemoProvider(byte[] content) : ICloudStorageProvider
{
    public string ProviderName => "demo";
    public int RangeRequests { get; private set; }

    public Task<IReadOnlyList<CloudFile>> ListFilesAsync(string? folderId, CancellationToken cancellationToken = default)
        => Task.FromResult<IReadOnlyList<CloudFile>>(
            [new CloudFile("demo-object-01", "demo.txt", content.LongLength)]);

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
