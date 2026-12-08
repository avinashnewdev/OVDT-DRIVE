# OVDT-DRIVE — Architecture

## Target platform

- Windows 11 x64 first.
- Electron desktop shell for the dashboard and settings.
- Node.js core with provider-neutral storage interfaces.
- WinFsp candidate for the Windows drive-letter mount, subject to license review.
- Infinity Player integration after stable streaming support exists.

## Components

```text
OVDT-DRIVE
├── Electron desktop shell
│   ├── Hardened BrowserWindow
│   ├── Minimal context-isolated preload API
│   └── Dashboard and settings UI
├── Core service
│   ├── Provider contract
│   ├── Range-read pipeline
│   ├── Bounded LRU cache
│   └── Encrypted local session store
├── Storage providers
│   ├── Mock provider (tests)
│   └── Telegram MTProto provider (one configured chat per root)
└── Windows filesystem adapter (planned)
    └── WinFsp candidate; maps remote objects to a drive letter
```

## Current implementation

- `StorageProvider` defines list, stat, and byte-range read operations.
- `RangeCache` provides a bounded in-memory LRU cache and coalesces identical in-flight reads.
- `MockProvider` supplies deterministic in-memory data for tests.
- `TelegramProvider` lists document messages from one configured chat and retrieves byte ranges through teleproto's chunked download iterator.
- `EncryptedSessionStore` stores a teleproto session string only after OS-backed encryption is available; Electron main process is intended to inject Electron safeStorage.
- Electron window uses context isolation, sandboxing, disabled Node integration, and a minimal preload bridge.

## Key engineering decisions

1. Keep the storage provider separate from the Windows filesystem layer.
2. Use MTProto via teleproto for user-account access. Do not use the Bot API for this drive design.
3. A Telegram chat/channel is a file collection root, not a native folder tree. Folder semantics need an explicit OVDT metadata model.
4. Use bounded, configurable cache. Zero local buffering is not a realistic streaming promise.
5. Support read-only mounting first. Add writes only after conflict handling, retries, and integrity tests.
6. Never expose API credentials or session strings to the renderer.
7. Complete WinFsp licensing review before packaging a proprietary application.

## Remaining implementation sequence

- Verify tests on Windows and Linux.
- Complete Telegram sign-in and encrypted session persistence in Electron main.
- Add provider pagination, metadata refresh, and live test-account coverage.
- Implement WinFsp adapter and Windows mount lifecycle.
- Add upload, folder model, rename, and delete.
- Verify media playback and Infinity Player compatibility.

## Non-goals for the first release

- No public relay server.
- No third-party custody of Telegram session credentials.
- No promise of unlimited storage or permanent backup.
- No automatic remote deletion or modification.
