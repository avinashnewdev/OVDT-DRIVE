# OVDT-DRIVE — Initial Architecture

## Target platform

- Windows 11 x64 first.
- Native Windows virtual filesystem integration.
- Desktop control panel for sign-in, provider settings, cache settings, and mount status.
- Infinity Player integration after stable streaming support exists.

## Proposed components

```text
OVDT-DRIVE
├── Desktop app
│   ├── Sign-in and account status
│   ├── Drive mount / unmount controls
│   └── Cache and diagnostics settings
├── Core service
│   ├── Provider abstraction
│   ├── File and folder metadata
│   ├── Range-based read pipeline
│   ├── Bounded cache manager
│   └── Secure local IPC
├── Telegram provider (first provider)
│   ├── Authentication and session protection
│   ├── Remote file listing
│   └── Chunk/range retrieval
└── Windows filesystem adapter
    └── Maps remote files to a drive letter
```

## Key engineering decisions

1. Keep the storage provider separate from the Windows filesystem layer. This allows additional providers later.
2. Prefer a native filesystem adapter such as WinFsp for a real drive-letter mount. Confirm its current licensing and deployment requirements before packaging.
3. Keep the UI separate from the privileged filesystem and credential-handling code.
4. Use bounded, configurable cache storage. Streaming may buffer chunks; zero local disk usage is not a realistic promise.
5. Support read-only mounting first. Add write operations only after conflict handling, retries, and data-integrity tests exist.
6. Treat Telegram as a storage transport, not as a guaranteed permanent backup service.

## Initial implementation sequence

- Establish repository conventions and tests.
- Implement provider-neutral file metadata and range-read interfaces.
- Implement a mock provider and test streaming/cache behavior without real credentials.
- Add Telegram authentication and provider operations.
- Add Windows mounting.
- Validate real media playback and Infinity Player compatibility.

## Non-goals for the first milestone

- No public relay server.
- No sharing Telegram session credentials with a third party.
- No promise of unlimited storage.
- No automatic deletion or modification of remote files.
