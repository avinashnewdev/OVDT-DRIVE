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
- CI runs `npm audit fix` (non-breaking fixes only) followed by a full-tree `npm audit --audit-level=high`. As of the current audit, the high-severity `tar` advisory is auto-fixable without a major dependency downgrade; moderate advisories remain in build tooling and must be reviewed rather than bypassed with `--force`.
- Sign release binaries when a suitable code-signing identity is available.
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
