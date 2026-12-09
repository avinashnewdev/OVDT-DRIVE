# OVDT-DRIVE

**Online Virtual Drive — a Windows cloud-drive project with Telegram as its first storage provider.**

OVDT-DRIVE is being built to let Windows users browse cloud files through a drive-letter interface and stream supported media with partial reads and a bounded local cache, rather than downloading every complete file first.

## Current status

**Implemented foundations:** responsive dashboard, hardened Electron desktop shell, provider-neutral Node and C# range-streaming core, offline LRU regression sandbox, Telegram MTProto sign-in, encrypted local session store, chat selection, remote file listing, upload with progress, streamed download to a user-selected path, owner-only confirmed deletion, authenticated loopback range bridge, .NET 8 read-only Dokan adapter, and mount/unmount controls.

**Still in development:** real-account verification, Windows build/runtime testing, robust indexing/pagination, retry and transfer recovery, virtual folders, rename, and Infinity Player integration. This is not a production release.

The GitHub Pages preview demonstrates the design only:
- [Open the browser dashboard preview](https://avinashnewdev.github.io/OVDT-DRIVE/)
- [View dashboard source](./index.html)

The browser preview cannot sign in to Telegram. The desktop app is required for Telegram access.

## Run the Windows desktop developer preview

Requires Windows 11 x64, Node.js 22 or newer, .NET 8 SDK, and the official Dokany runtime:

```powershell
npm install
npm run build:drivefs
npm start
```

In the desktop app, choose **Connect Telegram** and enter your own API ID, API Hash, and phone number. Get API credentials from [my.telegram.org](https://my.telegram.org). Telegram login codes and 2-step verification prompts are entered in the app. Do not send credentials, OTPs, or session strings to anyone.

The app lets you choose a Telegram chat/channel, list document/media messages, upload files, download a selected file to a path you choose, and delete only messages sent by your own account after confirmation. The Dokan adapter is read-only; writes through the mounted drive are disabled. Windows compilation and core regression tests pass in CI. The Windows installer and portable build have been generated successfully by GitHub Actions, and the artifacts include SHA-256 checksums. Real Windows 11 installation, Dokany driver setup, and mount testing on a user's PC are still pending. Install the official [Dokany 2.x v2.3.1.1000 runtime](https://github.com/dokan-dev/dokany/releases/tag/v2.3.1.1000) separately before mounting. Do not install Dokany 3.x with this DokanNet 2.x adapter.

To create the Windows installer and portable build locally, run:

```powershell
npm run build:win
```

The installer does not currently bundle or install the Dokany driver. OVDT-DRIVE builds are not code-signed yet, so Windows may show an unknown-publisher/SmartScreen warning. Do not disable SmartScreen; wait for a signed release and verify the published SHA-256 checksums.

## Design direction

Warm light-grey workspace, graphite sidebar, white rounded cards, coral accent, clean typography, subtle borders, and responsive spacing—based on the supplied visual reference.

## Architecture and security

- Telegram access uses MTProto through teleproto, not the Bot API.
- A selected Telegram chat/channel acts as a file collection root; Telegram messages are not a native folder tree.
- The core reads files in byte ranges and uses a bounded in-memory cache.
- Telegram session data and API credentials are stored through Electron safeStorage in the desktop app. If OS-backed encryption is unavailable, saving fails rather than falling back to plaintext.
- Ordinary Telegram cloud chats are not end-to-end encrypted like Secret Chats.
- A virtual drive still needs some local buffering. Zero local disk usage is not a realistic promise.
- The current Windows adapter reads 512 KiB blocks and uses a 64 MiB RAM-only LRU cache. OVDT does not persist streamed file chunks to a C:/D: cache folder in this version. Windows and media applications may still maintain their own independent caches.
- Cloud playback requires an internet connection. For offline playback, use the explicit Download action to save a file to a location you choose. Drive streaming itself remains online and does not save a full-file cache.
- Provider/account limits, bandwidth, and service changes apply; this is not guaranteed unlimited or permanent backup storage.

See [Windows build guide](docs/BUILDING.md), [Third-party notices](THIRD_PARTY_NOTICES.md), [Architecture](docs/ARCHITECTURE.md), [Technical decisions](docs/TECHNICAL_DECISIONS.md), [Session security](docs/SESSION_SECURITY.md), [Security](docs/SECURITY.md), and [Roadmap](docs/ROADMAP.md).

## Development roadmap

1. Finish and verify Telegram account connection and chat browsing.
2. Add pagination, reliable indexing, retry/throttling, and transfer integrity.
3. Add upload recovery, virtual-folder model, and safe rename semantics; manual download and owner-only confirmed delete are implemented.
4. Install Dokany and verify the Dokan Windows virtual drive on a real Windows 11 PC.
5. Verify partial reads and media playback on Windows.
6. Integrate with Infinity Player.
7. Complete security, license, installer, and release testing.

## License

License selection is pending. Until a license is added, all rights are reserved by the repository owner; do not assume the code is open for reuse.
