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

Use **Dokan / Dokany** for the Windows drive-letter mount.

Reasons:
- Dokany supports Windows 11 and provides a user-mode filesystem API backed by its installed driver.
- DokanNet 2.3.0.3 is the .NET wrapper; its NuGet package targets .NET 8 and is MIT-licensed.
- Pair it with the Dokany 2.x driver, currently v2.3.1.1000. Do not install a Dokany 3.x runtime with this v2 binding; the native DLL/driver ABI is versioned.
- The Dokany driver and core libraries are LGPL-licensed, which is more suitable for a closed-source desktop app than WinFsp's GPLv3/commercial-license model, provided LGPL obligations are followed.

Licensing and distribution:
- Keep DokanNet dynamically linked as a normal NuGet dependency.
- Include required MIT/LGPL notices and provide the corresponding LGPL source/replacement rights when distributing the driver/runtime.
- The current OVDT build does not bundle the Dokany driver installer. Users must install the official Dokany 2.x v2.3.1.1000 runtime separately.
- Review the exact release assets and licenses again before packaging any third-party installer.

## Cache and streaming

- First core cache is bounded, in-memory LRU; it does not write full files to C: or D:.
- Production disk cache, if enabled, must be bounded, configurable, per-account isolated, and cleared through an explicit user control.
- Telegram transfers are chunked RPC requests; there is no single native "stream file" request. OVDT-DRIVE must fetch only the requested ranges plus small read-ahead buffers.
- The filesystem adapter must implement correct EOF, short-read, cancellation, and retry behavior.

## Test policy

- Unit tests use a deterministic mock provider and a fake Telegram client.
- Live Telegram integration tests require a user-owned test account and locally supplied credentials; never place those credentials in CI or Git.
- Windows mount tests must run on Windows with the Dokany runtime installed. Linux CI cannot prove Windows filesystem correctness.
