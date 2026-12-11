# Development Roadmap

## Implemented in the current development branches

- [x] Electron desktop shell with hardened renderer/preload boundary and local dashboard.
- [x] Telegram phone/code/2FA login and locally generated QR login.
- [x] Encrypted Telegram session persistence through Electron safeStorage; fail closed if OS encryption is unavailable.
- [x] Source-chat file listing, upload, user-selected download, and owner-only confirmed message deletion.
- [x] Provider-neutral .NET range-streaming core, authenticated loopback bridge, bounded RAM LRU cache, and read-only Dokany adapter.
- [x] Windows installer/portable packaging workflow, npm dependency audit, SBOM, and SHA-256 checksums.
- [x] Automatic Telegram session restore at desktop startup.
- [x] Configurable metadata auto-sync, manual sync, drive letter, and volume label.
- [x] Bounded transient-download retry with partial-file cleanup; upload retry intentionally disabled to avoid duplicate messages.
- [x] Bounded local transfer history and explicit offline pin/unpin with byte-count verification.
- [x] Documentation for security, architecture, building, and Telegram account handling.

## Still required before a public stable release

### Windows 11 / Dokany acceptance (requires a real Windows machine)
- [ ] Install the exact supported Dokany 2.x runtime and verify mount/unmount.
- [ ] Verify occupied drive-letter rejection and volume-label changes after remount.
- [ ] Test directory enumeration, file metadata, EOF, short reads, seeking, cancellation, and disconnect behavior.
- [ ] Test a large file and repeated random range reads without full-file local caching.
- [ ] Test app shutdown, crash/restart, and stale mount cleanup.

### Live Telegram acceptance (requires a user-owned test account)
- [ ] Verify phone login, QR login, 2FA, cancellation, logout, and encrypted session restore.
- [ ] Verify listing, metadata refresh, upload, download, delete, and offline pin/unpin.
- [ ] Exercise transient network interruption and Telegram FloodWait/rate-limit handling.
- [ ] Confirm transfer history does not contain secrets or local absolute paths.

### Release and supply chain
- [ ] Commit and review a deterministic package-lock.json; switch CI installs to npm ci after the lockfile is present.
- [ ] Resolve or explicitly review all npm audit findings, including packaging/dev dependencies.
- [ ] Complete an independent security and license review.
- [ ] Configure a trusted Windows code-signing certificate and verify signed installer/portable binaries.
- [ ] Publish a tagged GitHub Release with installer, portable build, SBOM, checksums, and recovery notes.

## Planned product work (not currently available)

- [ ] Google Drive provider: OAuth authorization-code flow with PKCE, protected refresh-token storage, pagination, quotas, and provider-specific tests.
- [ ] OneDrive provider: Microsoft identity platform OAuth with PKCE, protected token storage, delta sync, throttling, and provider-specific tests.
- [ ] Virtual folders and safe rename semantics.
- [ ] Infinity Player integration and real media playback validation.
- [ ] Read/write virtual-drive support only after conflict detection, atomic writes, and recovery tests are designed.

## Explicit constraints

- The currently enabled cloud account provider is Telegram only. Google Drive and OneDrive are not implemented.
- The virtual drive is read-only; upload and delete are separate desktop-app actions.
- The RAM streaming cache is bounded; explicit offline pins consume local disk space.
- CI builds and mock tests do not prove Windows driver runtime behavior or live Telegram account correctness.
- OVDT-DRIVE remains an experimental preview until all acceptance and release gates above are completed.
