# Development Roadmap

## Phase 0 — Foundation
- [x] Create repository
- [x] Define goals and initial security principles
- [x] Document system architecture
- [x] Document privacy and threat model
- [ ] Select and pin implementation toolchain
- [ ] Add CI checks and test structure

## Dashboard prototype
- [x] Add responsive clean dashboard based on the supplied visual reference
- [x] Add navigation, search, filters, sorting, and preview-only file/folder interactions
- [x] Document demo-mode limitations clearly

## Phase 1 — Provider-neutral core
- [ ] File/folder metadata models
- [ ] Provider interface
- [ ] Range-read interface
- [ ] Bounded cache with configurable directory and size
- [ ] Mock provider tests

## Phase 2 — Telegram provider
- [ ] Secure sign-in flow
- [ ] Local session protection
- [ ] List remote files and folders
- [ ] Chunked/range reads
- [ ] Retry, throttling, and integrity handling

## Phase 3 — Windows virtual drive
- [ ] Evaluate and integrate WinFsp
- [ ] Mount/unmount lifecycle
- [ ] Read-only filesystem operations
- [ ] Drive-letter and error handling
- [ ] Windows 11 test matrix

## Phase 4 — File management
- [ ] Upload
- [ ] Create folders
- [ ] Rename and delete with confirmation
- [ ] Conflict and interrupted-transfer handling

## Phase 5 — Media and Infinity Player
- [ ] Verify HTTP/range streaming behavior
- [ ] Test MP4, MKV, and supported container formats
- [ ] Tune read-ahead and cache for 10–30 Mbps connections
- [ ] Integrate with Infinity Player without forcing full-file downloads

## Phase 6 — Release readiness
- [ ] Automated tests and security review
- [ ] Dependency and license review
- [ ] Signed installer and portable package
- [ ] User documentation and recovery guide
