# Technical decisions and verified constraints

## Telegram client

Use **teleproto** (MTProto) rather than the Telegram Bot API for the planned personal-account cloud provider.

Reasons:
- The Bot API is bot-oriented and its official getFile download limit is currently 20 MB.
- MTProto supports a signed-in user account and message history in chats/channels available to that account.
- teleproto provides iterDownload(), which yields file data in chunks and supports offset, limit, requestSize, and AbortSignal.
- GramJS was archived in July 2026; its maintainers point new development to teleproto. Do not add the archived GramJS package as a new dependency.

Implementation notes:
- The user must select a source chat/channel. Telegram messages are not a native folder hierarchy; OVDT-DRIVE maps a selected chat to a drive root.
- Store stable source identifiers and message IDs, not Telegram InputPeer objects copied between accounts.
- Respect Telegram FloodWait responses; never retry in a tight loop.
- Telegram ordinary cloud chats are not end-to-end encrypted like Secret Chats.
- A Telegram account can be limited or banned for abusive automation; keep requests conservative and user-initiated.

## Windows virtual filesystem

WinFsp is the leading candidate for a Windows drive-letter mount. Its user-mode filesystem architecture avoids writing a kernel driver from scratch and supports Windows 11.

Licensing gate:
- WinFsp is GPLv3 with a special exception for Free/Libre and Open Source Software; a commercial license is also offered.
- Before shipping a proprietary/closed-source OVDT-DRIVE installer, complete a legal/license review and obtain the appropriate permission if required.
- Do not bundle or redistribute WinFsp until its current installer and redistribution terms have been reviewed.

## Cache and streaming

- First core cache is bounded, in-memory LRU; it does not write full files to C: or D:.
- Production disk cache, if enabled, must be bounded, configurable, per-account isolated, and cleared through an explicit user control.
- Telegram transfers are chunked RPC requests; there is no single native "stream file" request. OVDT-DRIVE must fetch only the requested ranges plus small read-ahead buffers.
- The filesystem adapter must implement correct EOF, short-read, cancellation, and retry behavior.

## Test policy

- Unit tests use a deterministic mock provider and a fake Telegram client.
- Live Telegram integration tests require a user-owned test account and locally supplied credentials; never place those credentials in CI or Git.
- Windows mount tests must run on Windows with WinFsp installed. Linux CI cannot prove Windows filesystem correctness.
