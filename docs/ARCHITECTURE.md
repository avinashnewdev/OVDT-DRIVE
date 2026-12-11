# OVDT-DRIVE — Architecture

## Target platform

- Windows 11 x64 first.
- Electron desktop shell for dashboard, account connection, and settings.
- Node.js core with a provider-neutral Telegram adapter and authenticated local bridge.
- .NET 8 provider-neutral streaming core.
- DokanNet + Dokany 2.x for the Windows drive-letter mount.
- Infinity Player integration after stable streaming support exists.

## Components

```text
OVDT-DRIVE
├── Electron desktop shell
│   ├── Hardened BrowserWindow and minimal preload API
│   ├── Telegram sign-in, chat picker, upload/download/delete controls
│   └── Dashboard and drive mount controls
├── Node service
│   ├── Telegram MTProto provider and metadata cache
│   ├── Encrypted local session store
│   └── Authenticated loopback HTTP range bridge
├── .NET provider-neutral core (src/OVDT.Core)
│   ├── ICloudStorageProvider
│   ├── CloudFile metadata model
│   ├── BoundedRangeCache (memory-only LRU)
│   └── CloudFileStream (seekable range-backed stream)
└── Windows filesystem adapter (windows/OVDT.DriveFs)
    ├── LoopbackHttpProvider implements ICloudStorageProvider
    └── Dokan read-only file operations over CloudFileStream
```

## Current implementation

- Electron window uses context isolation, sandboxing, disabled Node integration, restrictive CSP, and a minimal preload bridge.
- Telegram sign-in, OTP/2FA prompts, chat selection, document listing, upload/download progress, user-selected streamed downloads, and owner-only confirmed message deletion are implemented in the desktop main process.
- `EncryptedSessionStore` stores API credentials and the Telegram session using Electron safeStorage encryption. The renderer never receives the session string.
- `TelegramProvider` lists files from one selected Telegram chat, caches message metadata, and reads byte ranges through teleproto.
- `createLocalBridge` exposes authenticated loopback-only HTTP endpoints. The bearer token is passed to the child process through stdin, not command-line arguments.
- `OVDT.Core` provides the provider-neutral `ICloudStorageProvider`, `CloudFile`, bounded memory-only LRU cache, and seekable `CloudFileStream`.
- `LoopbackHttpProvider` adapts the authenticated Node bridge to the .NET provider contract and validates every HTTP Content-Range response.
- The Dokan adapter uses a shared 64 MiB C# LRU cache and 512 KiB streaming blocks. Node's bridge cache is set to zero capacity to avoid double-caching; it still coalesces identical in-flight reads.
- The mounted drive is read-only. File uploads, manual downloads, and owner-only deletes are performed through the desktop UI, not through the read-only drive letter.
- Non-secret app preferences are persisted separately from the encrypted Telegram session. A configurable timer refreshes the selected chat's file index at the selected interval; it never downloads complete file contents as part of metadata sync.
- The Dokan volume label is configurable and passed over the existing private stdin configuration channel. The drive letter and label changes are applied on the next mount after unmounting.
- The Electron main process restores an existing encrypted Telegram session on startup; teleproto connection retries remain bounded. The UI does not receive session material.
- Transfer history is a bounded local metadata log. Explicit offline pins are downloaded into a dedicated app-data directory with free-space checks, temporary-file cleanup, and byte-count verification. Unpin removes only the local copy.
- The .NET filesystem core is provider-neutral, but the currently enabled Node-side account provider is Telegram only. Google Drive and OneDrive require separate OAuth/token-storage/provider adapters and are not advertised as available.
- `OVDT.Sandbox` is an offline regression harness that verifies byte-range correctness, cache reuse, and LRU eviction without Telegram credentials or network calls.
- The .NET publish is not single-file so the DokanNet assembly remains a replaceable separate file for license compliance.

## Key engineering decisions

1. Keep the provider contract separate from the Windows filesystem adapter.
2. Use Telegram MTProto via teleproto for user-account access. Do not use the Bot API for this drive design.
3. A Telegram chat/channel is a file collection root, not a native folder tree. Virtual folders need an explicit metadata model.
4. Streaming reads fixed-size blocks into a bounded RAM cache. OVDT does not write the whole remote file to C:/D: for drive reads; Windows or media applications may maintain their own unrelated caches.
5. Keep the first Windows mount read-only. Add writes only after conflict handling, retries, and data-integrity tests.
6. Never expose API credentials or session strings to the renderer.
7. Dokany 2.x v2.3.1.1000 is paired with DokanNet 2.3.0.3. The driver runtime is installed separately.

## Remaining implementation sequence

1. Complete the Windows 11 + Dokany acceptance checklist in `docs/WINDOWS_ACCEPTANCE.md`.
2. Run live Telegram acceptance using a test account; never place credentials in CI, GitHub, or chat.
3. Commit and review `package-lock.json`, then use deterministic `npm ci` installs in CI.
4. Review all dependency and license findings; configure and validate trusted Windows code signing.
5. Publish a tagged release only after the Windows, Telegram, security, and release gates pass.
6. Add Google Drive and OneDrive as separate provider adapters only after OAuth, token protection, quota/rate-limit handling, and provider-specific tests are implemented.
7. Add virtual folders, safe rename, and any writable-drive behavior only with an explicit metadata/conflict model and data-integrity tests.
8. Verify real media playback and integrate Infinity Player after range streaming is stable on Windows.

The automated CI workflow proves JavaScript tests, dependency audit checks, the offline .NET streaming sandbox, and adapter compilation. It does not install the Dokany driver or sign in to Telegram; those remain real-machine acceptance tests.

## Non-goals for the first release

- No public relay server.
- No third-party custody of Telegram session credentials.
- No promise of unlimited storage or permanent backup.
- No automatic remote deletion or modification.
