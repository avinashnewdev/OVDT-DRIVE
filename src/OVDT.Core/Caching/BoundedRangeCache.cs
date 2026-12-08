namespace OVDT.Core.Caching;

/// <summary>
/// A process-memory LRU cache with a strict byte limit. This first implementation
/// deliberately avoids writing cloud content to disk. A persistent cache can be
/// added behind the same contract after its encryption and cleanup policy is tested.
/// </summary>
public sealed class BoundedRangeCache
{
    private readonly object _gate = new();
    private readonly long _capacityBytes;
    private readonly Dictionary<string, LinkedListNode<Entry>> _entries = new(StringComparer.Ordinal);
    private readonly LinkedList<Entry> _lru = new();
    private long _usedBytes;

    public BoundedRangeCache(long capacityBytes)
    {
        if (capacityBytes < 0) throw new ArgumentOutOfRangeException(nameof(capacityBytes));
        _capacityBytes = capacityBytes;
    }

    public long CapacityBytes => _capacityBytes;
    public long UsedBytes { get { lock (_gate) return _usedBytes; } }

    public bool TryGet(string key, out byte[] data)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(key);
        lock (_gate)
        {
            if (!_entries.TryGetValue(key, out var node))
            {
                data = Array.Empty<byte>();
                return false;
            }
            _lru.Remove(node);
            _lru.AddFirst(node);
            data = node.Value.Data;
            return true;
        }
    }

    public void Put(string key, byte[] data)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(key);
        ArgumentNullException.ThrowIfNull(data);
        if (data.LongLength > _capacityBytes || _capacityBytes == 0) return;

        var copy = data.ToArray();
        lock (_gate)
        {
            if (_entries.Remove(key, out var existing))
            {
                _lru.Remove(existing);
                _usedBytes -= existing.Value.Data.LongLength;
            }

            while (_usedBytes + copy.LongLength > _capacityBytes && _lru.Last is not null)
            {
                var oldest = _lru.Last;
                _lru.RemoveLast();
                _entries.Remove(oldest.Value.Key);
                _usedBytes -= oldest.Value.Data.LongLength;
            }

            var node = _lru.AddFirst(new Entry(key, copy));
            _entries[key] = node;
            _usedBytes += copy.LongLength;
        }
    }

    public void Clear()
    {
        lock (_gate)
        {
            _entries.Clear();
            _lru.Clear();
            _usedBytes = 0;
        }
    }

    private sealed record Entry(string Key, byte[] Data);
}
