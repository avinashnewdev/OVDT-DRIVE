# OVDT-DRIVE

**Online Virtual Drive — Telegram-backed cloud storage for Windows.**

OVDT-DRIVE is an open-source project to build a Windows virtual drive that can access files stored in cloud storage without downloading every complete file to the PC first.

## Project goals

- Mount cloud files as a Windows drive letter.
- Browse folders and manage files.
- Stream supported media using partial/range reads where the storage provider supports them.
- Offer configurable local caching so users can control disk usage.
- Protect account sessions and stored data.
- Integrate with Infinity Player after the core drive is stable.

## Planned storage provider

Telegram is the first planned provider. The implementation will use Telegram's supported client/API protocol and will clearly explain the privacy limitations of ordinary Telegram cloud chats. Telegram cloud storage is not end-to-end encrypted like Secret Chats.

## Security principles

- Never commit API credentials, login codes, session files, tokens, or private keys.
- Keep credentials and session data local to the user's Windows account.
- Encrypt sensitive local session data at rest.
- Bind any local helper/API service to loopback only unless the user explicitly configures otherwise.
- Use least-privilege permissions and validate all file paths and requests.
- Do not claim that the application is malware-free or fully secure without independent testing.

## Development status

<badge>Planning / early development</badge>

This repository is at the initial architecture stage. No production-ready installer or virtual drive is available yet.

## Planned milestones

1. Architecture, threat model, and development setup.
2. Secure Telegram sign-in and account/session handling.
3. Read-only cloud file browser and metadata layer.
4. Streaming reads and bounded cache.
5. Windows virtual drive mount.
6. Upload, delete, rename, and folder operations.
7. Infinity Player integration.
8. Packaging, signing, testing, and release.

## Important limitations

- A virtual drive is not the same as unlimited free storage. Provider limits, account restrictions, bandwidth, and service changes apply.
- Streaming still needs some local buffering/cache; the goal is to avoid downloading the entire file unnecessarily.
- Do not use early development builds for the only copy of important files.

## Contributing

The architecture and implementation are being developed incrementally. Security-sensitive changes should include tests and a clear explanation of their threat model.

## License

License selection is pending. Until a license is added, all rights are reserved by the repository owner; do not assume the code is open for reuse.
