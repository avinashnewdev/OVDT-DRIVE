using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using OVDT.Core.Abstractions;
using OVDT.Core.Models;

namespace OVDT.DriveFs;

internal sealed class LoopbackHttpProvider : ICloudStorageProvider, IDisposable
{
    private readonly string _baseUrl;
    private readonly HttpClient _http;
    private readonly object _sizesLock = new();
    private Dictionary<string, long> _fileSizes = new(StringComparer.Ordinal);

    public LoopbackHttpProvider(string baseUrl, string token)
    {
        _baseUrl = baseUrl.TrimEnd('/');
        _http = new HttpClient { Timeout = TimeSpan.FromMinutes(3) };
        _http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
    }

    public string ProviderName => "telegram";

    public async Task<IReadOnlyList<CloudFile>> ListFilesAsync(
        string? folderId,
        CancellationToken cancellationToken = default)
    {
        // Telegram chats are the current root. Folder IDs are reserved for the
        // future virtual-folder metadata layer.
        using var response = await _http.GetAsync(_baseUrl + "/v1/files", cancellationToken)
            .ConfigureAwait(false);
        response.EnsureSuccessStatusCode();

        await using var body = await response.Content.ReadAsStreamAsync(cancellationToken)
            .ConfigureAwait(false);
        using var json = await JsonDocument.ParseAsync(body, cancellationToken: cancellationToken)
            .ConfigureAwait(false);

        if (!json.RootElement.TryGetProperty("files", out var files) || files.ValueKind != JsonValueKind.Array)
            throw new IOException("The local Telegram bridge returned an invalid file list.");

        var result = new List<CloudFile>();
        var nextSizes = new Dictionary<string, long>(StringComparer.Ordinal);
        foreach (var item in files.EnumerateArray())
        {
            cancellationToken.ThrowIfCancellationRequested();
            var id = item.GetProperty("id").GetString() ?? "";
            var name = MakeSafeName(item.GetProperty("name").GetString() ?? "telegram-file");
            var size = item.GetProperty("size").GetInt64();
            var contentType = item.TryGetProperty("mimeType", out var mime)
                ? mime.GetString()
                : "application/octet-stream";
            DateTimeOffset? modifiedAt = null;
            if (item.TryGetProperty("modifiedAt", out var modified) && modified.ValueKind == JsonValueKind.String &&
                DateTimeOffset.TryParse(modified.GetString(), CultureInfo.InvariantCulture,
                    DateTimeStyles.RoundtripKind, out var parsed))
                modifiedAt = parsed;

            var file = new CloudFile(id, name, size, modifiedAt, contentType);
            file.Validate();
            result.Add(file);
            nextSizes[id] = size;
        }

        lock (_sizesLock) _fileSizes = nextSizes;
        return result;
    }

    public async Task<byte[]> ReadRangeAsync(
        string fileId,
        long offset,
        int count,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(fileId)) throw new ArgumentException("A file ID is required.", nameof(fileId));
        if (offset < 0 || count <= 0 || offset > long.MaxValue - count)
            throw new ArgumentOutOfRangeException(nameof(offset));
        long fileSize;
        lock (_sizesLock)
        {
            if (!_fileSizes.TryGetValue(fileId, out fileSize))
                throw new FileNotFoundException("The file is not present in the current Telegram index.", fileId);
        }
        if (offset + count > fileSize)
            throw new ArgumentOutOfRangeException(nameof(count), "The requested range exceeds the file length.");

        using var request = new HttpRequestMessage(HttpMethod.Get,
            _baseUrl + "/v1/files/" + Uri.EscapeDataString(fileId));
        request.Headers.Range = new RangeHeaderValue(offset, offset + count - 1);
        using var response = await _http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellationToken)
            .ConfigureAwait(false);

        if (response.StatusCode != HttpStatusCode.PartialContent)
            throw new IOException($"The local bridge returned HTTP {(int)response.StatusCode} for a byte-range request.");

        var range = response.Content.Headers.ContentRange;
        if (range?.From != offset || range.To != offset + count - 1 || range.Length != fileSize)
            throw new IOException("The local bridge returned a mismatched Content-Range header.");

        var data = await response.Content.ReadAsByteArrayAsync(cancellationToken).ConfigureAwait(false);
        if (data.Length != count)
            throw new EndOfStreamException($"The local bridge returned {data.Length} bytes; expected {count}.");
        return data;
    }

    public void Dispose() => _http.Dispose();

    private static string MakeSafeName(string original)
    {
        var invalid = Path.GetInvalidFileNameChars().ToHashSet();
        invalid.Add('/');
        invalid.Add('\\');
        var chars = original.Select(ch => invalid.Contains(ch) || char.IsControl(ch) ? '_' : ch).ToArray();
        var name = new string(chars).Trim().TrimEnd('.', ' ');
        if (string.IsNullOrWhiteSpace(name) || name is "." or "..") name = "telegram-file";
        return name.Length > 240 ? name[..240] : name;
    }
}
