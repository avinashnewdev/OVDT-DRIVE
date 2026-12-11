# Security and Privacy Baseline

## Sensitive assets

- Telegram API ID/hash and authentication state.
- Telegram session keys.
- Local cache contents and filenames.
- Any encryption keys and local IPC tokens.

## Threats to address

- Accidental credential/session leakage in logs, crash reports, or Git commits.
- Malware or another local process accessing the session or cache.
- Unauthorized access to a local helper service.
- Path traversal and malformed remote filenames.
- Partial/corrupt downloads and unsafe retry behavior.
- Compromised releases or dependencies.

## Required safeguards

- Store secrets outside the repository and exclude them from version control.
- Protect local session data using Electron safeStorage's Windows account-bound encryption (DPAPI) and restrictive file permissions. This does not protect against malware already running as the same Windows user.
- Never log login codes, session strings, API hashes, bearer tokens, or encryption keys.
- Bind local services to 127.0.0.1 by default and require unpredictable per-run authentication tokens.
- The local HTTP range bridge accepts one bounded byte range per request, requires a bearer token, refuses non-loopback connections, caps concurrent connections and headers, and applies request/connection timeouts.
- Abort upstream file reads when a local client disconnects.
- Keep renderer JavaScript in an external same-origin file and disallow inline scripts through Content Security Policy.
- Restrict Electron top-level navigation and redirects to the exact trusted local dashboard file.
- The Dokan adapter receives the bridge token over a private child-process stdin pipe; never pass it in command-line arguments or logs.
- Validate paths and normalize remote filenames before mapping them to Windows paths.
- Verify downloaded chunks and handle interrupted transfers safely.
- Pin and review dependencies; commit `package-lock.json` after reviewing a dependency update and generate a software bill of materials for releases.
- CI pins the vulnerable transitive `tar` package to patched version 8.0.2 and audits the full dependency tree with `npm audit --audit-level=high`. Moderate advisories remain in packaging dependencies and must be reviewed rather than bypassed with `--force`.
- Sign release binaries when a suitable code-signing identity is available.
- Support Telegram QR and phone-based authorization through the main process only. QR tokens are short-lived, generated locally, delivered only to the trusted renderer over a narrow preload event, and never logged or sent to an external QR service.
- Allow cancellation of in-progress authentication and reject outstanding verification prompts when the user cancels or closes the app. Bound verification input size and reject untrusted IPC senders.
- Pin the QR encoder dependency and include it in the full npm dependency audit; do not load QR-generation code from a remote CDN.
- Store non-secret sync and drive preferences separately from Telegram credentials; validate sync intervals, Windows drive letters, and volume labels at the main-process IPC boundary.
- Run scheduled metadata refresh only while the desktop app is open, the Telegram client is authorized, and a storage chat is selected. Do not sync file contents or persist Telegram secrets in the preferences file.
- Require the drive to be unmounted before changing its mount letter or volume label; reject occupied drive letters and invalid Windows volume-label characters.
- Keep transfer history in a separate local metadata file containing only bounded names, sizes, states, and timestamps; do not persist local download paths, OTPs, API hashes, or Telegram session strings.
- Write offline pins to a dedicated app-data folder using a temporary file, verify the received byte count against Telegram metadata, check free disk space first, and expose only basename-validated removal operations. Removing a pin must never delete the Telegram original.
- Retry only transient download network failures, remove partial files before retry, and do not blindly retry uploads because the server may already have accepted a timed-out upload.
- Provide a clear local disconnect action that clears encrypted credentials/session data. Explain that this does not revoke the active Telegram session remotely; users must revoke it separately in Telegram Settings → Devices.

## Telegram privacy note

Ordinary Telegram cloud chats and channels are not end-to-end encrypted. Secret Chats are a different feature and are not a general-purpose cloud file store. Users should not upload sensitive or irreplaceable data unless they understand this limitation and maintain an independent backup.

## Development safety

- Use mock credentials/provider fixtures in tests.
- Never ask users to paste OTPs, passwords, or session strings into GitHub issues or chat.
- Do not disable Windows Defender or SmartScreen to run development builds.
- Early builds must be treated as experimental, not as security-audited software.

## Security reporting

Do not publish working credentials, session files, or exploit details in public issues. Report security concerns privately to the repository owner.
