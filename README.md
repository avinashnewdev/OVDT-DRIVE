# OVDT-DRIVE

**Online Virtual Drive — a Windows cloud-drive project with Telegram as its first storage provider.**

OVDT-DRIVE is being built to let Windows users browse cloud files through a drive-letter interface and stream supported media with partial reads and a bounded local cache, rather than downloading every complete file first.

## Current status

**Implemented foundations:** responsive dashboard, Electron desktop shell, provider-neutral range cache, mock provider, Telegram MTProto adapter, Telegram sign-in flow, encrypted local session store, chat selection, and remote file-listing UI.

**Still in development:** live-account verification, robust file indexing/pagination, upload and file-management operations, the Windows virtual-drive adapter, and Infinity Player integration. This is not a production release.

The GitHub Pages preview demonstrates the design only:
- [Open the browser dashboard preview](https://avinashnewdev.github.io/OVDT-DRIVE/)
- [View dashboard source](./index.html)

The browser preview cannot sign in to Telegram. The desktop app is required for Telegram access.

## Run the Windows desktop developer preview

Requires Node.js 22 or newer and npm:

```powershell
npm install
npm run build:drivefs
npm start
```

In the desktop app, choose **Connect Telegram** and enter your own API ID, API Hash, and phone number. Get API credentials from [my.telegram.org](https://my.telegram.org). Telegram login codes and 2-step verification prompts are entered in the app. Do not send credentials, OTPs, or session strings to anyone.

The app currently lets you choose a Telegram chat/channel, list document/media messages, and upload files to that selected chat. A read-only Dokan filesystem adapter, authenticated local range bridge, and Electron mount/unmount controls are now in the repository. Windows packaging, compilation, and real Windows 11 mount testing are still pending. Install the official [Dokany runtime](https://github.com/dokan-dev/dokany/releases) separately before mounting.

## Design direction

Warm light-grey workspace, graphite sidebar, white rounded cards, coral accent, clean typography, subtle borders, and responsive spacing—based on the supplied visual reference.

## Architecture and security

- Telegram access uses MTProto through teleproto, not the Bot API.
- A selected Telegram chat/channel acts as a file collection root; Telegram messages are not a native folder tree.
- The core reads files in byte ranges and uses a bounded in-memory cache.
- Telegram session data and API credentials are stored through Electron safeStorage in the desktop app. If OS-backed encryption is unavailable, saving fails rather than falling back to plaintext.
- Ordinary Telegram cloud chats are not end-to-end encrypted like Secret Chats.
- A virtual drive still needs some local buffering. Zero local disk usage is not a realistic promise.
- Provider/account limits, bandwidth, and service changes apply; this is not guaranteed unlimited or permanent backup storage.

See [Architecture](docs/ARCHITECTURE.md), [Technical decisions](docs/TECHNICAL_DECISIONS.md), [Session security](docs/SESSION_SECURITY.md), [Security](docs/SECURITY.md), and [Roadmap](docs/ROADMAP.md).

## Development roadmap

1. Finish and verify Telegram account connection and chat browsing.
2. Add pagination, reliable indexing, retry/throttling, and transfer integrity.
3. Add upload, folder model, rename, and delete with confirmations.
4. Implement the Windows virtual drive with a reviewed filesystem framework/license.
5. Verify partial reads and media playback on Windows.
6. Integrate with Infinity Player.
7. Complete security, license, installer, and release testing.

## License

License selection is pending. Until a license is added, all rights are reserved by the repository owner; do not assume the code is open for reuse.
