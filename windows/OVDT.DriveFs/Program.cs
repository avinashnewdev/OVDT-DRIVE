using System.Net;
using System.Net.Http.Headers;
using System.Security.AccessControl;
using System.Text.Json;
using DokanNet;
using DokanNet.Logging;

internal sealed record RemoteEntry(string Id, string Name, long Size, string MimeType, DateTime? ModifiedAt);

internal sealed class OvdTFileSystem : IDokanOperations
{
    private const int MaxRangeBytes = 8 * 1024 * 1024;
    private readonly string _baseUrl;
    private readonly HttpClient _http;
    private readonly object _sync = new();
    private Dictionary<string, RemoteEntry> _byName = new(StringComparer.OrdinalIgnoreCase);
    private DateTime _lastRefreshUtc = DateTime.MinValue;
    public string? ActualMountPoint { get; private set; }

    public OvdTFileSystem(string baseUrl, string token)
    {
        _baseUrl = baseUrl.TrimEnd('/');
        _http = new HttpClient { Timeout = TimeSpan.FromMinutes(3) };
        _http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
    }

    private void Refresh(bool force = false)
    {
        lock (_sync)
        {
            if (!force && DateTime.UtcNow - _lastRefreshUtc < TimeSpan.FromSeconds(10))
                return;

            using var response = _http.GetAsync(_baseUrl + "/v1/files").GetAwaiter().GetResult();
            response.EnsureSuccessStatusCode();
            using var json = JsonDocument.Parse(response.Content.ReadAsStringAsync().GetAwaiter().GetResult());
            var entries = json.RootElement.GetProperty("files").EnumerateArray()
                .Select(item => new RemoteEntry(
                    item.GetProperty("id").GetString() ?? "",
                    item.GetProperty("name").GetString() ?? "file",
                    item.GetProperty("size").GetInt64(),
                    item.TryGetProperty("mimeType", out var mime) ? mime.GetString() ?? "application/octet-stream" : "application/octet-stream",
                    item.TryGetProperty("modifiedAt", out var modified) && modified.ValueKind == JsonValueKind.String
                        ? DateTime.Parse(modified.GetString()!, null, System.Globalization.DateTimeStyles.RoundtripKind)
                        : null))
                .Where(entry => !string.IsNullOrWhiteSpace(entry.Id) && entry.Size >= 0)
                .ToList();

            var map = new Dictionary<string, RemoteEntry>(StringComparer.OrdinalIgnoreCase);
            foreach (var entry in entries)
            {
                var safeName = MakeSafeName(entry.Name);
                var uniqueName = safeName;
                var suffix = 2;
                while (map.ContainsKey(uniqueName))
                {
                    var extension = Path.GetExtension(safeName);
                    var stem = Path.GetFileNameWithoutExtension(safeName);
                    uniqueName = stem + " (" + suffix++ + ")" + extension;
                }
                map.Add(uniqueName, entry with { Name = uniqueName });
            }
            _byName = map;
            _lastRefreshUtc = DateTime.UtcNow;
        }
    }

    private static string MakeSafeName(string original)
    {
        var invalid = Path.GetInvalidFileNameChars().ToHashSet();
        invalid.Add('/');
        invalid.Add('\\');
        var chars = original.Select(ch => invalid.Contains(ch) || char.IsControl(ch) ? '_' : ch).ToArray();
        var name = new string(chars).Trim().TrimEnd('.', ' ');
        if (string.IsNullOrWhiteSpace(name)) name = "telegram-file";
        if (name.Length > 240) name = name[..240];
        var stem = Path.GetFileNameWithoutExtension(name);
        var reserved = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            { "CON", "PRN", "AUX", "NUL", "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "COM9", "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9" };
        if (reserved.Contains(stem)) name = "_" + name;
        return name;
    }

    private static string NormalizePath(string path) => (path ?? "").Trim().TrimStart('\\', '/').TrimEnd('\\', '/');

    private bool TryGetEntry(string path, out RemoteEntry entry)
    {
        Refresh();
        return _byName.TryGetValue(NormalizePath(path), out entry!);
    }

    private static FileInformation ToFileInformation(RemoteEntry entry, string? requestedPath = null) => new()
    {
        FileName = requestedPath ?? entry.Name,
        Attributes = FileAttributes.Archive,
        Length = entry.Size,
        CreationTime = entry.ModifiedAt,
        LastAccessTime = entry.ModifiedAt,
        LastWriteTime = entry.ModifiedAt
    };

    public NtStatus CreateFile(string fileName, DokanNet.FileAccess access, FileShare share, FileMode mode,
        FileOptions options, FileAttributes attributes, IDokanFileInfo info)
    {
        var normalized = NormalizePath(fileName);
        if (normalized.Length == 0)
        {
            info.IsDirectory = true;
            info.Context = null;
            return mode == FileMode.Open || mode == FileMode.OpenOrCreate ? NtStatus.Success : NtStatus.AccessDenied;
        }
        if (normalized.Contains('/') || normalized.Contains('\\')) return NtStatus.ObjectPathNotFound;
        if (info.IsDirectory) return DokanResult.NotADirectory;

        RemoteEntry entry;
        try
        {
            if (!TryGetEntry(normalized, out entry!)) return NtStatus.ObjectNameNotFound;
        }
        catch { return NtStatus.Unsuccessful; }

        if (mode == FileMode.OpenOrCreate || mode == FileMode.CreateNew) return DokanResult.AlreadyExists;
        if (mode != FileMode.Open) return NtStatus.AccessDenied;
        info.IsDirectory = false;
        info.Context = entry;
        return NtStatus.Success;
    }

    public void Cleanup(string fileName, IDokanFileInfo info) { }

    public void CloseFile(string fileName, IDokanFileInfo info) { info.Context = null; }

    public NtStatus ReadFile(string fileName, byte[] buffer, out int bytesRead, long offset, IDokanFileInfo info)
    {
        bytesRead = 0;
        if (offset < 0 || info.IsDirectory) return info.IsDirectory ? NtStatus.FileIsADirectory : NtStatus.InvalidParameter;
        try
        {
            var entry = info.Context as RemoteEntry;
            if (entry is null && !TryGetEntry(fileName, out entry!)) return NtStatus.ObjectNameNotFound;
            if (offset >= entry.Size || buffer.Length == 0) return NtStatus.Success;

            var remaining = (int)Math.Min(buffer.Length, entry.Size - offset);
            while (bytesRead < remaining)
            {
                var count = Math.Min(MaxRangeBytes, remaining - bytesRead);
                var start = offset + bytesRead;
                using var request = new HttpRequestMessage(HttpMethod.Get,
                    _baseUrl + "/v1/files/" + Uri.EscapeDataString(entry.Id));
                request.Headers.Range = new RangeHeaderValue(start, start + count - 1);
                using var response = _http.Send(request, HttpCompletionOption.ResponseHeadersRead);
                if (response.StatusCode != HttpStatusCode.PartialContent)
                    return bytesRead > 0 ? NtStatus.Success : NtStatus.Unsuccessful;
                var contentRange = response.Content.Headers.ContentRange;
                if (contentRange?.From != start || contentRange.To != start + count - 1 || contentRange.Length != entry.Size)
                    return bytesRead > 0 ? NtStatus.Success : NtStatus.Unsuccessful;
                var data = response.Content.ReadAsByteArrayAsync().GetAwaiter().GetResult();
                if (data.Length == 0) break;
                if (data.Length > count) return bytesRead > 0 ? NtStatus.Success : NtStatus.Unsuccessful;
                Buffer.BlockCopy(data, 0, buffer, bytesRead, data.Length);
                bytesRead += data.Length;
                if (data.Length < count) break;
            }
            return NtStatus.Success;
        }
        catch
        {
            return bytesRead > 0 ? NtStatus.Success : NtStatus.Unsuccessful;
        }
    }

    public NtStatus WriteFile(string fileName, byte[] buffer, out int bytesWritten, long offset, IDokanFileInfo info)
    { bytesWritten = 0; return NtStatus.AccessDenied; }

    public NtStatus FlushFileBuffers(string fileName, IDokanFileInfo info) => NtStatus.Success;

    public NtStatus GetFileInformation(string fileName, out FileInformation fileInfo, IDokanFileInfo info)
    {
        if (info.IsDirectory || NormalizePath(fileName).Length == 0)
        {
            fileInfo = new FileInformation { FileName = fileName, Attributes = FileAttributes.Directory };
            return NtStatus.Success;
        }
        try
        {
            var entry = info.Context as RemoteEntry;
            if (entry is null && !TryGetEntry(fileName, out entry!))
            { fileInfo = default; return NtStatus.ObjectNameNotFound; }
            fileInfo = ToFileInformation(entry, fileName);
            return NtStatus.Success;
        }
        catch { fileInfo = default; return NtStatus.Unsuccessful; }
    }

    public NtStatus FindFiles(string fileName, out IList<FileInformation> files, IDokanFileInfo info)
    {
        try
        {
            Refresh();
            files = NormalizePath(fileName).Length == 0
                ? _byName.Values.OrderBy(entry => entry.Name, StringComparer.OrdinalIgnoreCase).Select(entry => ToFileInformation(entry)).ToList()
                : new List<FileInformation>();
            return NtStatus.Success;
        }
        catch { files = new List<FileInformation>(); return NtStatus.Unsuccessful; }
    }

    public NtStatus FindFilesWithPattern(string fileName, string searchPattern, out IList<FileInformation> files, IDokanFileInfo info)
    {
        var status = FindFiles(fileName, out var all, info);
        var pattern = string.IsNullOrWhiteSpace(searchPattern) ? "*" : searchPattern;
        files = all.Where(item => System.IO.Enumeration.FileSystemName.MatchesSimpleExpression(pattern, item.FileName, true)).ToList();
        return status;
    }

    public NtStatus SetFileAttributes(string fileName, FileAttributes attributes, IDokanFileInfo info) => NtStatus.AccessDenied;
    public NtStatus SetFileTime(string fileName, DateTime? creationTime, DateTime? lastAccessTime, DateTime? lastWriteTime, IDokanFileInfo info) => NtStatus.AccessDenied;
    public NtStatus DeleteFile(string fileName, IDokanFileInfo info) => NtStatus.AccessDenied;
    public NtStatus DeleteDirectory(string fileName, IDokanFileInfo info) => NtStatus.AccessDenied;
    public NtStatus MoveFile(string oldName, string newName, bool replace, IDokanFileInfo info) => NtStatus.AccessDenied;
    public NtStatus SetEndOfFile(string fileName, long length, IDokanFileInfo info) => NtStatus.AccessDenied;
    public NtStatus SetAllocationSize(string fileName, long length, IDokanFileInfo info) => NtStatus.AccessDenied;
    public NtStatus LockFile(string fileName, long offset, long length, IDokanFileInfo info) => NtStatus.Success;
    public NtStatus UnlockFile(string fileName, long offset, long length, IDokanFileInfo info) => NtStatus.Success;

    public NtStatus GetDiskFreeSpace(out long freeBytesAvailable, out long totalNumberOfBytes, out long totalNumberOfFreeBytes, IDokanFileInfo info)
    {
        try
        {
            Refresh();
            totalNumberOfBytes = _byName.Values.Sum(entry => entry.Size);
            freeBytesAvailable = 0;
            totalNumberOfFreeBytes = 0;
            return NtStatus.Success;
        }
        catch
        {
            freeBytesAvailable = 0;
            totalNumberOfBytes = 0;
            totalNumberOfFreeBytes = 0;
            return NtStatus.Unsuccessful;
        }
    }

    public NtStatus GetVolumeInformation(out string volumeLabel, out FileSystemFeatures features,
        out string fileSystemName, out uint maximumComponentLength, IDokanFileInfo info)
    {
        volumeLabel = "OVDT-DRIVE";
        features = FileSystemFeatures.ReadOnlyVolume | FileSystemFeatures.UnicodeOnDisk | FileSystemFeatures.CasePreservedNames;
        fileSystemName = "OVDT";
        maximumComponentLength = 255;
        return NtStatus.Success;
    }

    public NtStatus GetFileSecurity(string fileName, out FileSystemSecurity? security, AccessControlSections sections, IDokanFileInfo info)
    { security = null; return NtStatus.NotImplemented; }

    public NtStatus SetFileSecurity(string fileName, FileSystemSecurity security, AccessControlSections sections, IDokanFileInfo info)
        => NtStatus.AccessDenied;

    public NtStatus Mounted(string mountPoint, IDokanFileInfo info)
    {
        try { Refresh(force: true); }
        catch { return NtStatus.Unsuccessful; }
        ActualMountPoint = mountPoint;
        Console.WriteLine("MOUNTED:" + mountPoint);
        return NtStatus.Success;
    }

    public NtStatus Unmounted(IDokanFileInfo info) => NtStatus.Success;

    public NtStatus FindStreams(string fileName, out IList<FileInformation> streams, IDokanFileInfo info)
    { streams = Array.Empty<FileInformation>(); return NtStatus.NotImplemented; }
}

internal sealed class MountConfig
{
    public string Url { get; set; } = "";
    public string Token { get; set; } = "";
    public string MountPoint { get; set; } = "Z:\\";
}

internal static class Program
{
    private static async Task<int> Main()
    {
        if (!OperatingSystem.IsWindows())
        {
            Console.Error.WriteLine("Dokan drive mounting is available on Windows only.");
            return 2;
        }

        var line = await Console.In.ReadLineAsync();
        if (string.IsNullOrWhiteSpace(line))
        {
            Console.Error.WriteLine("Missing mount configuration on standard input.");
            return 2;
        }

        MountConfig? config;
        try { config = JsonSerializer.Deserialize<MountConfig>(line, new JsonSerializerOptions { PropertyNameCaseInsensitive = true }); }
        catch { config = null; }
        if (config is null || !Uri.TryCreate(config.Url, UriKind.Absolute, out var uri) ||
            uri.Scheme != Uri.UriSchemeHttp || uri.Host != "127.0.0.1" ||
            string.IsNullOrWhiteSpace(config.Token) ||
            !System.Text.RegularExpressions.Regex.IsMatch(config.MountPoint, "^[A-Za-z]:\\\\?$"))
        {
            Console.Error.WriteLine("Invalid local mount configuration.");
            return 2;
        }

        try
        {
            using var dokan = new Dokan(new NullLogger());
            var fileSystem = new OvdTFileSystem(config.Url, config.Token);
            var builder = new DokanInstanceBuilder(dokan)
                .ConfigureLogger(() => new NullLogger())
                .ConfigureOptions(options =>
                {
                    options.MountPoint = config.MountPoint;
                    options.Options = DokanOptions.WriteProtection | DokanOptions.MountManager |
                        DokanOptions.CurrentSession | DokanOptions.AllowIpcBatching;
                });

            using var instance = builder.Build(fileSystem);
            Console.WriteLine("READY:" + config.MountPoint);
            var waitForUnmount = instance.WaitForFileSystemClosedAsync(uint.MaxValue);
            while (!waitForUnmount.IsCompleted)
            {
                var commandTask = Console.In.ReadLineAsync();
                var completed = await Task.WhenAny(waitForUnmount, commandTask);
                if (completed == waitForUnmount) break;
                var command = await commandTask;
                if (command is null || command.Equals("UNMOUNT", StringComparison.OrdinalIgnoreCase))
                {
                    dokan.RemoveMountPoint(fileSystem.ActualMountPoint ?? config.MountPoint);
                    break;
                }
            }
            await waitForUnmount;
            Console.WriteLine("UNMOUNTED:" + config.MountPoint);
            return 0;
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine("MOUNT_ERROR:" + ex.Message);
            return 1;
        }
    }
}
