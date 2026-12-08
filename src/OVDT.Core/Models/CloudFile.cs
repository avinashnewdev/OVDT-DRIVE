namespace OVDT.Core.Models;

public sealed record CloudFile(
    string Id,
    string Name,
    long Length,
    DateTimeOffset? ModifiedAt = null,
    string? ContentType = null)
{
    public void Validate()
    {
        if (string.IsNullOrWhiteSpace(Id))
            throw new ArgumentException("A provider file ID is required.", nameof(Id));
        if (string.IsNullOrWhiteSpace(Name) || Name is "." or ".." ||
            Name.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0 ||
            Name.Contains('/') || Name.Contains('\\'))
            throw new ArgumentException("The file name is invalid.", nameof(Name));
        if (Length < 0)
            throw new ArgumentOutOfRangeException(nameof(Length));
    }
}
