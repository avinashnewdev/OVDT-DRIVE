using OVDT.Core.Abstractions;
using OVDT.Core.Caching;
using OVDT.Core.Models;

namespace OVDT.Core.Streaming;

/// <summary>
/// Read-only seekable stream over a provider file. Reads only the requested
/// fixed-size blocks; the full remote file is never downloaded by this stream.
/// </summary>
public sealed class CloudFileStream : Stream
{
    public const int DefaultBlockSize = 256 * 1024;

    private readonly ICloudStorageProvider _provider;
    private readonly CloudFile _file;
    private readonly BoundedRangeCache _cache;
    private readonly int _blockSize;
    private long _position;
    private bool _disposed;

    public CloudFileStream(ICloudStorageProvider provider, CloudFile file,
        BoundedRangeCache cache, int blockSize = DefaultBlockSize)
    {
        _provider = provider ?? throw new ArgumentNullException(nameof(provider));
        _file = file ?? throw new ArgumentNullException(nameof(file));
        _cache = cache ?? throw new ArgumentNullException(nameof(cache));
        _file.Validate();
        if (blockSize < 4096 || blockSize > 4 * 1024 * 1024)
            throw new ArgumentOutOfRangeException(nameof(blockSize), "Block size must be between 4 KiB and 4 MiB.");
        _blockSize = blockSize;
    }

    public override bool CanRead => !_disposed;
    public override bool CanSeek => !_disposed;
    public override bool CanWrite => false;
    public override long Length { get { ThrowIfDisposed(); return _file.Length; } }
    public override long Position
    {
        get { ThrowIfDisposed(); return _position; }
        set { ThrowIfDisposed(); if (value < 0 || value > _file.Length) throw new ArgumentOutOfRangeException(nameof(value)); _position = value; }
    }

    public override int Read(byte[] buffer, int offset, int count)
    {
        ArgumentNullException.ThrowIfNull(buffer);
        if (offset < 0 || count < 0 || offset > buffer.Length - count) throw new ArgumentOutOfRangeException();
        return ReadAsync(buffer.AsMemory(offset, count)).AsTask().GetAwaiter().GetResult();
    }

    public override async ValueTask<int> ReadAsync(Memory<byte> buffer, CancellationToken cancellationToken = default)
    {
        ThrowIfDisposed();
        if (buffer.Length == 0 || _position >= _file.Length) return 0;

        var total = 0;
        while (buffer.Length > 0 && _position < _file.Length)
        {
            cancellationToken.ThrowIfCancellationRequested();
            var blockStart = (_position / _blockSize) * _blockSize;
            var blockLength = (int)Math.Min(_blockSize, _file.Length - blockStart);
            var key = $"{_provider.ProviderName}:{_file.Id}:{blockStart}:{blockLength}";

            if (!_cache.TryGet(key, out var block))
            {
                block = await _provider.ReadRangeAsync(_file.Id, blockStart, blockLength, cancellationToken)
                    .ConfigureAwait(false);
                if (block.Length != blockLength)
                    throw new IOException($"Provider returned {block.Length} bytes; expected {blockLength}.");
                _cache.Put(key, block);
            }

            var inBlock = (int)(_position - blockStart);
            var copyLength = Math.Min(buffer.Length, block.Length - inBlock);
            block.AsMemory(inBlock, copyLength).CopyTo(buffer);
            buffer = buffer[copyLength..];
            _position += copyLength;
            total += copyLength;
        }
        return total;
    }

    public override long Seek(long offset, SeekOrigin origin)
    {
        ThrowIfDisposed();
        var target = origin switch
        {
            SeekOrigin.Begin => offset,
            SeekOrigin.Current => checked(_position + offset),
            SeekOrigin.End => checked(_file.Length + offset),
            _ => throw new ArgumentOutOfRangeException(nameof(origin))
        };
        if (target < 0 || target > _file.Length) throw new IOException("Seek target is outside the file.");
        _position = target;
        return _position;
    }

    public override void Flush() { ThrowIfDisposed(); }
    public override void SetLength(long value) => throw new NotSupportedException("Cloud streams are read-only.");
    public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException("Cloud streams are read-only.");

    protected override void Dispose(bool disposing)
    {
        _disposed = true;
        base.Dispose(disposing);
    }

    private void ThrowIfDisposed()
    {
        if (_disposed) throw new ObjectDisposedException(nameof(CloudFileStream));
    }
}
