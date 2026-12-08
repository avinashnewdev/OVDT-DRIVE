# Development Roadmap

## Phase 0 — Foundation
- [x] Create repository
- [x] Define goals and initial security principles
- [x] Document system architecture and threat model
- [x] Add Node.js project metadata and automated test workflow
- [x] Select Telegram MTProto client (teleproto); record WinFsp licensing gate

## Dashboard prototype
- [x] Add responsive clean dashboard based on the supplied visual reference
- [x] Add navigation, search, filters, sorting, and preview-only file/folder interactions
- [x] Document demo-mode limitations clearly

## Phase 1 — Provider-neutral core
- [x] Define provider interface and byte-range contract
- [x] Implement bounded in-memory LRU range cache
- [x] Add deterministic mock provider
- [x] Add unit tests for range reads, EOF, eviction, invalid ranges, and missing files
- [ ] Run tests in GitHub Actions and fix any failures
- [ ] Add persistent bounded disk cache with safe atomic writes

## Phase 2 — Telegram provider
- [x] Implement a source-chat-scoped Telegram provider adapter
- [x] Implement chunk-based reads through teleproto iterDownload
- [x] Add fake-client tests for listing and range reads
- [ ] Verify Telegram adapter against a user-owned test account
- [ ] Add secure sign-in and local session protection
- [ ] Add bounded indexing, pagination, and refresh handling
- [ ] Add retry, throttling, and integrity handling
- [ ] Add upload and metadata-safe file management

## Phase 3 — Windows virtual drive
- [ ] Complete WinFsp licensing and packaging review
- [ ] Implement Windows filesystem adapter
- [ ] Mount/unmount lifecycle and drive-letter selection
- [ ] Read-only filesystem operations and correct EOF semantics
- [ ] Drive-letter and error handling
- [ ] Windows 11 test matrix

## Phase 4 — File management
- [ ] Upload with progress and interrupted-transfer recovery
- [ ] Folder model (Telegram chat-backed virtual folders)
- [ ] Rename and delete with explicit confirmation
- [ ] Conflict and interrupted-transfer handling

## Phase 5 — Media and Infinity Player
- [ ] Verify end-to-end range streaming behavior on Windows
- [ ] Test MP4, MKV, and supported container formats
- [ ] Tune read-ahead and cache for 10–30 Mbps connections
- [ ] Integrate with Infinity Player without forcing full-file downloads

## Phase 6 — Release readiness
- [ ] Automated tests and independent security review
- [ ] Dependency and license review
- [ ] Signed installer and portable package
- [ ] User documentation and recovery guide
