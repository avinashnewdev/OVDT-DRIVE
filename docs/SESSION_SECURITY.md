# Local Telegram session security

A teleproto session string is a long-lived account credential. Anyone who obtains it may be able to access the Telegram account. It must be treated like a password.

## Required desktop behavior

- Use only Electron safeStorage asynchronous APIs (Windows DPAPI-backed protection) from the main process.
- Check isAsyncEncryptionAvailable() before saving or loading; reject implementations that expose only deprecated synchronous APIs.
- Fail closed if OS-backed encryption is unavailable. Never silently fall back to plaintext.
- Save encrypted bytes to the app's per-user data directory using a temporary file and atomic rename.
- Never send the session string to the renderer, browser localStorage, logs, crash reports, telemetry, or Git.
- Clear the local encrypted session when the user explicitly chooses Disconnect and remove local data.
- Explain that Windows account compromise or malware running as the same user can still access the app's active session.

## Current implementation status

src/security/encrypted-session-store.js implements an injected safeStorage adapter and atomic encrypted file writes. The Electron main process now uses Electron safeStorage and keeps Telegram authentication in the main process. Unit tests use a fake encryption adapter; those tests prove the store contract only. They do not prove Windows DPAPI behavior. Real-account sign-in and Windows-specific verification remain release gates.
