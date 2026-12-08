# OVDT-DRIVE — Architecture

## Target platform

- Windows 11 x64 first.
- Electron desktop shell for dashboard, account connection, and settings.
- Node.js core with provider-neutral storage interfaces.
- DokanNet + Dokany driver for the Windows drive-letter mount.
- Infinity Player integration after stable streaming support exists.

## Components

```text
OVDT-DRIVE
├── Electron desktop shell
│   ├── Hardened BrowserWindow
│   ├── Minimal context-isolated preload API
│   ├── Telegram sign-in and chat picker
│   └── Dashboard, upload, and mount controls
├── Core service
│   ├── Provider contract
│   ├── Range-read pipeline
│   ├── Bounded in-memory LRU cache
│   ├── Authenticated loopback HTTP range bridge
│   └── Encrypted local session store
├── Storage providers
│   ├── Mock provider (tests)
│   └── Telegram MTProto provider (one configured chat per root)
└── Windows filesystem adapter
    └── .NET 8 + DokanNet; read-only file operations over loopback ranges
```

## Current implementation

- `StorageProvider` defines list, stat, and byte-range read operations.
- `RangeCache` provides a bounded in-memory LRU cache and coalesces identical in-flight reads.
- `MockProvider` supplies deterministic in-memory data for tests.
- `TelegramProvider` lists document messages from one configured chat and retrieves byte ranges through teleproto's chunked download iterator.
- Electron main process handles Telegram sign-in, OTP/2FA prompts, chat selection, file listing, and native file-picker uploads.
- `EncryptedSessionStore` stores Telegram API credentials and the session only through Electron safeStorage async encryption; the renderer never receives the session string.
- `createLocalBridge` exposes authenticated loopback-only HTTP endpoints and enforces single bounded byte-range reads.
- `windows/OVDT.DriveFs` contains a .NET 8 read-only Dokan adapter that lists Telegram files and reads their requested ranges through the local bridge.
- Electron IPC can launch and stop the Dokan adapter; the adapter is built separately and the Dokany runtime must be installed on Windows.
- Electron window uses context isolation, sandboxing, disabled Node integration, restrictive CSP, and a minimal preload bridge.

## Key engineering decisions

1. Keep the storage provider separate from the Windows filesystem layer.
2. Use MTProto via teleproto for user-account access. Do not use the Bot API for this drive design.
3. A Telegram chat/channel is a file collection root, not a native folder tree. Folder semantics need an explicit OVDT metadata model.
4. Use bounded, configurable cache. Zero local buffering is not a realistic streaming promise.
5. The first Windows mount is read-only. Add writes only after conflict handling, retries, and integrity tests.
6. Never expose API credentials or session strings to the renderer.
7. Follow DokanNet MIT and Dokany LGPL notice/source obligations before distribution.

## Remaining implementation sequence

- Compile and package the .NET drive adapter in Windows CI.
- Verify Dokany runtime installation and mount/unmount on Windows 11.
- Verify Telegram sign-in, file listing, and upload against a user-owned test account.
- Add provider pagination, metadata refresh, FloodWait handling, retries, and integrity checks.
- Add virtual folders, safe rename, and confirmed delete semantics.
- Verify media playback and Infinity Player compatibility.

## Non-goals for the first release

- No public relay server.
- No third-party custody of Telegram session credentials.
- No promise of unlimited storage or permanent backup.
- No automatic remote deletion or modification.
