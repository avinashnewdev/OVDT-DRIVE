# OVDT-DRIVE

**Online Virtual Drive — a Windows cloud-drive project with Telegram planned as its first storage provider.**

OVDT-DRIVE aims to let Windows users browse cloud files through a drive-letter interface and stream supported media with partial reads and a bounded local cache, rather than downloading every entire file first.

## Current status

**Current milestone:** Dashboard prototype, Electron desktop shell, provider-neutral range cache, Telegram MTProto adapter, encrypted-session storage contract, and automated tests are committed. Windows mount and real-account integration are still in development.

The repository now includes a responsive dashboard preview at the GitHub Pages entry point:

- [Open the OVDT-DRIVE dashboard preview](https://avinashnewdev.github.io/OVDT-DRIVE/)
- [View the dashboard source](./index.html)

The dashboard demonstrates navigation, search, filters, sorting, sample folders, and preview-only file selection. **The browser preview is not connected to Telegram.** The Electron shell is the desktop starting point, but login, real cloud operations, and a Windows drive mount are not complete yet.

## Project goals

- Mount cloud files as a Windows drive letter.
- Browse folders and manage files.
- Stream supported media using partial/range reads where the storage provider supports them.
- Offer configurable local caching so users can control disk usage.
- Protect account sessions and stored data.
- Integrate with Infinity Player after the core drive is stable.

## Design direction

The dashboard follows the supplied visual reference: warm light-grey workspace, graphite sidebar, white rounded cards, coral accent, clean typography, subtle borders, and responsive spacing.

## Planned storage provider

Telegram is the first planned provider. The implementation will use Telegram's supported client/API protocol and will clearly explain the privacy limitations of ordinary Telegram cloud chats. Telegram cloud storage is not end-to-end encrypted like Secret Chats.

## Security principles

- Never commit API credentials, login codes, session files, tokens, or private keys.
- Keep credentials and session data local to the user's Windows account.
- Encrypt sensitive local session data at rest.
- Bind any local helper/API service to loopback only unless the user explicitly configures otherwise.
- Use least-privilege permissions and validate all file paths and requests.
- Do not claim that the application is malware-free or fully secure without independent testing.

## Run the desktop shell (developer preview)\n\nRequires Node.js 22 or newer and npm:\n\n\`\`\`powershell\nnpm install\nnpm start\n\`\`\`\n\nThe shell loads the dashboard in a hardened Electron window. It does not yet connect a Telegram account or mount a Windows drive.\n\n## Development roadmap

1. Dashboard and interaction prototype.
2. Provider-neutral range-read interface, bounded LRU cache, mock provider, and tests.
3. Complete and verify Telegram MTProto adapter and secure Windows session handling.
4. Read-only cloud file browser and metadata layer.
5. Streaming reads and bounded cache.
6. Windows virtual drive mount.
7. Upload, delete, rename, and folder operations.
8. Infinity Player integration.
9. Packaging, signing, testing, and release.

See [Architecture](docs/ARCHITECTURE.md), [Technical decisions](docs/TECHNICAL_DECISIONS.md), [Session security](docs/SESSION_SECURITY.md), [Security](docs/SECURITY.md), and [Roadmap](docs/ROADMAP.md).

## Important limitations

- A virtual drive is not the same as unlimited free storage. Provider limits, account restrictions, bandwidth, and service changes apply.
- Streaming still needs some local buffering/cache; the goal is to avoid downloading the entire file unnecessarily.
- Do not use early development builds for the only copy of important files.
- The dashboard preview is not a production cloud client.

## License

License selection is pending. Until a license is added, all rights are reserved by the repository owner; do not assume the code is open for reuse.
