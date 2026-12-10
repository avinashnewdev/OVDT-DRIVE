# Development Roadmap

## Phase 0 — Foundation
- [x] Create repository
- [x] Define goals, architecture, and initial security principles
- [x] Add Node.js project metadata and automated test workflow
- [x] Select Telegram MTProto client (teleproto) and DokanNet/Dokany filesystem stack

## Dashboard and desktop shell
- [x] Add responsive clean dashboard based on the supplied visual reference
- [x] Add navigation, search, filters, sorting, and preview-only browser interactions
- [x] Add hardened Electron BrowserWindow and minimal context-isolated preload
- [x] Add desktop Telegram sign-in prompts for phone code, 2FA password, and email verification
- [x] Add encrypted local session/credential storage through injected OS safeStorage
- [x] Add Telegram dialog selection and source-chat file listing UI
- [ ] Verify Electron safeStorage behavior on Windows 11

## Phase 1 — Provider-neutral core
- [x] Add C# ICloudStorageProvider and CloudFile contracts
- [x] Add bounded memory-only LRU cache and seekable CloudFileStream
- [x] Add offline range-streaming regression sandbox for range correctness and LRU eviction
- [x] Integrate the C# core into the Dokan filesystem adapter
- [ ] Add a real Telegram provider directly in .NET (current provider is the authenticated Node bridge)
- [x] Define provider interface and byte-range contract
- [x] Implement bounded in-memory LRU range cache
- [x] Add authenticated loopback HTTP range bridge with bearer token and request-size limits
- [x] Add deterministic mock provider
- [x] Add unit tests for range reads, EOF, eviction, invalid ranges, and missing files
- [x] Add dashboard inline-script syntax regression test
- [x] Verify all current tests in Windows and Linux CI
- [ ] Add persistent bounded disk cache only if real workloads require it

## Phase 2 — Telegram provider
- [x] Implement source-chat-scoped Telegram provider adapter
- [x] Implement chunk-based reads through teleproto iterDownload
- [x] Add fake-client tests for listing and range reads
- [x] Add desktop account login and encrypted session persistence code
- [ ] Verify Telegram adapter and authentication against a user-owned test account
- [ ] Add bounded indexing, pagination, and refresh handling
- [ ] Add robust retry, throttling, and integrity handling
- [x] Add native file picker upload to selected Telegram chat with progress UI
- [ ] Test uploads on a real account and add interrupted-transfer recovery

## Phase 3 — Windows virtual drive
- [x] Select DokanNet 2.3.0.3 (MIT) + Dokany 2.3.1.1000 driver (LGPL)
- [x] Include third-party license notices and keep DokanNet DLL replaceable
- [x] Add .NET 8 read-only Dokan filesystem adapter backed by authenticated range bridge
- [x] Build and package the Windows installer and portable app; adapter build is verified in CI (Dokan driver runtime remains separately installed)
- [x] Add Electron mount/unmount lifecycle and drive-letter selection IPC and UI
- [ ] Verify read-only filesystem operations and correct EOF semantics
- [ ] Install/test Dokany runtime on Windows 11

## Phase 4 — File management
- [x] Upload with progress to selected Telegram chat
- [x] Stream a selected Telegram file to a user-chosen local path with progress and partial-file cleanup
- [ ] Interrupted-transfer recovery and retry-safe uploads
- [ ] Folder model (Telegram chat-backed virtual folders)
- [x] Delete messages sent by the signed-in account only, with explicit confirmation
- [ ] Rename and delete messages not owned by the signed-in account
- [ ] Conflict and interrupted-transfer handling

## Phase 5 — Media and Infinity Player
- [ ] Verify end-to-end range streaming behavior on Windows
- [ ] Test MP4, MKV, and supported container formats
- [ ] Tune read-ahead and cache for 10–30 Mbps connections
- [ ] Integrate with Infinity Player without forcing full-file downloads

## Phase 5.5 — Drive automation and settings
- [x] Add configurable automatic Telegram file-list sync intervals (1/5/15/30/60 minutes)
- [x] Add manual Sync now action and visible sync state/last-sync feedback
- [x] Persist non-secret application preferences separately from encrypted Telegram credentials
- [x] Add configurable Windows drive letter with occupied-letter rejection
- [x] Add configurable File Explorer volume label (apply on next mount)
- [ ] Verify auto-sync cadence, volume-label display, and letter changes on a real Windows 11 PC with a Telegram test account

## Phase 5.6 — Reliability and offline access
- [x] Restore an encrypted Telegram session automatically at desktop startup
- [x] Use bounded download retry for recognized transient network failures; clean partial files between attempts
- [x] Keep upload retries disabled unless an idempotency strategy can prevent duplicate Telegram messages
- [x] Record the last 100 transfer outcomes locally without saving local paths or credentials
- [x] Add explicit per-file offline pinning with disk-space checks and byte-count verification
- [x] Add safe local unpin that never deletes the Telegram original
- [ ] Verify recovery and offline pinning against a real Telegram account and Windows 11 filesystem
- [ ] Add Google Drive and OneDrive provider adapters with OAuth, token protection, quota handling, and provider-specific tests; no external provider is enabled yet

## Phase 6 — Release readiness
- [ ] Automated tests and independent security review
- [ ] Dependency and license review
- [ ] Code-signed installer and portable package (unsigned installer/portable build generated; signing still pending)
- [ ] User documentation and recovery guide
