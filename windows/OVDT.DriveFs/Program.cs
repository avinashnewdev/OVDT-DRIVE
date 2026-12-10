using System.IO;
using System.Security.AccessControl;
using System.Text.Json;
using DokanNet;
using DokanNet.Logging;
using OVDT.Core.Abstractions;
using OVDT.Core.Caching;
using OVDT.Core.Models;
using OVDT.Core.Streaming;
using OVDT.DriveFs;

internal sealed record OpenFileContext(CloudFile File, CloudFileStream Stream);

internal sealed class OvdTFileSystem : IDokanOperations, IDisposable
{
    private const int StreamBlockSize = 512 * 1024;
    private readonly ICloudStorageProvider _provider;
    private readonly string _volumeLabel;
    private readonly BoundedRangeCache _cache;
    private readonly object _sync = new();
    private readonly HashSet<CloudFileStream> _openStreams = new();
    private Dictionary<string, CloudFile> _byName = new(StringComparer.OrdinalIgnoreCase);
    private DateTime _lastRefreshUtc = DateTime.MinValue;
    public string? ActualMountPoint { get; private set; }

    public OvdTFileSystem(ICloudStorageProvider provider, BoundedRangeCache cache, string volumeLabel = "OVDT Cloud")
    {
        _provider = provider;
        _cache = cache;
        _volumeLabel = string.IsNullOrWhiteSpace(volumeLabel) ? "OVDT Cloud" : volumeLabel;
    }

    private void Refresh(bool force = false)
    {
        lock (_sync)
        {
            if (!force && DateTime.UtcNow - _lastRefreshUtc < TimeSpan.FromSeconds(10))
                return;

            var files = _provider.ListFilesAsync(null).GetAwaiter().GetResult();
            var map = new Dictionary<string, CloudFile>(StringComparer.OrdinalIgnoreCase);
            foreach (var file in files)
            {
                var safeName = MakeSafeName(file.Name);
                var uniqueName = safeName;
                var suffix = 2;
                while (map.ContainsKey(uniqueName))
                {
                    var extension = Path.GetExtension(safeName);
                    var stem = Path.GetFileNameWithoutExtension(safeName);
                    uniqueName = stem + " (" + suffix++ + ")" + extension;
                }

                var safeFile = file with { Name = uniqueName };
                safeFile.Validate();
                map.Add(uniqueName, safeFile);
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
        if (string.IsNullOrWhiteSpace(name) || name is "." or "..") name = "telegram-file";
        if (name.Length > 240) name = name[..240];
        var stem = Path.GetFileNameWithoutExtension(name);
        var reserved = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "CON", "PRN", "AUX", "NUL",
            "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "COM9",
            "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9"
        };
        if (reserved.Contains(stem)) name = "_" + name;
        return name;
    }

    private static string NormalizePath(string path) =>
        (path ?? "").Trim().TrimStart('\\', '/').TrimEnd('\\', '/');

    private bool TryGetEntry(string path, out CloudFile file)
    {
        Refresh();
        return _byName.TryGetValue(NormalizePath(path), out file!);
    }

    private static FileInformation ToFileInformation(CloudFile file, string? requestedPath = null) => new()
    {
        FileName = requestedPath ?? file.Name,
        Attributes = FileAttributes.Archive,
        Length = file.Length,
        CreationTime = file.ModifiedAt?.UtcDateTime,
        LastAccessTime = file.ModifiedAt?.UtcDateTime,
        LastWriteTime = file.ModifiedAt?.UtcDateTime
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

        CloudFile file;
        try
        {
            if (!TryGetEntry(normalized, out file!)) return NtStatus.ObjectNameNotFound;
        }
        catch { return NtStatus.Unsuccessful; }

        if (mode == FileMode.OpenOrCreate || mode == FileMode.CreateNew) return DokanResult.AlreadyExists;
        if (mode != FileMode.Open) return NtStatus.AccessDenied;

        var stream = new CloudFileStream(_provider, file, _cache, StreamBlockSize);
        lock (_sync) _openStreams.Add(stream);
        info.IsDirectory = false;
        info.Context = new OpenFileContext(file, stream);
        return NtStatus.Success;
    }

    public void Cleanup(string fileName, IDokanFileInfo info) { }

    public void CloseFile(string fileName, IDokanFileInfo info)
    {
        if (info.Context is OpenFileContext context)
        {
            lock (_sync) _openStreams.Remove(context.Stream);
            context.Stream.Dispose();
        }
        info.Context = null;
    }

    public NtStatus ReadFile(string fileName, byte[] buffer, out int bytesRead, long offset, IDokanFileInfo info)
    {
        bytesRead = 0;
        if (offset < 0) return NtStatus.InvalidParameter;
        if (info.IsDirectory) return NtStatus.AccessDenied;
        if (buffer.Length == 0) return NtStatus.Success;

        if (info.Context is not OpenFileContext context)
            return NtStatus.ObjectNameNotFound;
        if (offset >= context.File.Length) return NtStatus.Success;

        try
        {
            lock (context.Stream)
            {
                context.Stream.Position = offset;
                bytesRead = context.Stream.Read(buffer, 0, buffer.Length);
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
            var file = info.Context is OpenFileContext context
                ? context.File
                : TryGetEntry(fileName, out var found) ? found : null;
            if (file is null)
            { fileInfo = default; return NtStatus.ObjectNameNotFound; }
            fileInfo = ToFileInformation(file, fileName);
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
                ? _byName.Values.OrderBy(file => file.Name, StringComparer.OrdinalIgnoreCase)
                    .Select(file => ToFileInformation(file)).ToList()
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
            totalNumberOfBytes = _byName.Values.Sum(file => file.Length);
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
        volumeLabel = _volumeLabel;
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

    public void Dispose()
    {
        lock (_sync)
        {
            foreach (var stream in _openStreams) stream.Dispose();
            _openStreams.Clear();
            _cache.Clear();
        }
    }
}

internal sealed class MountConfig
{
    public string Url { get; set; } = "";
    public string Token { get; set; } = "";
    public string MountPoint { get; set; } = "Z:\\";
    public string VolumeLabel { get; set; } = "OVDT Cloud";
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
            !System.Text.RegularExpressions.Regex.IsMatch(config.MountPoint, "^[A-Za-z]:\\\\?$") ||
            string.IsNullOrWhiteSpace(config.VolumeLabel) || config.VolumeLabel.Length > 32 ||
            System.Text.RegularExpressions.Regex.IsMatch(config.VolumeLabel, "[<>:\"/\\\\|?*\\x00-\\x1f]") ||
            config.VolumeLabel.EndsWith(".") || config.VolumeLabel.EndsWith(" "))
        {
            Console.Error.WriteLine("Invalid local mount configuration.");
            return 2;
        }

        try
        {
            using var dokan = new Dokan(new NullLogger());
            using var provider = new LoopbackHttpProvider(config.Url, config.Token);
            using var fileSystem = new OvdTFileSystem(provider, new BoundedRangeCache(64 * 1024 * 1024), config.VolumeLabel);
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
            Console.WriteLine("UNMOUNTED:" + (fileSystem.ActualMountPoint ?? config.MountPoint));
            return 0;
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine("MOUNT_ERROR:" + ex.Message);
            return 1;
        }
    }
}
