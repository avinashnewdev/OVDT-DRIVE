# Windows 11 and Telegram acceptance checklist

This checklist is required before calling OVDT-DRIVE stable. CI compilation is not a substitute for these checks.

## Safety before testing

- Use a Telegram test account and a test chat/channel containing disposable sample files.
- Keep a separate backup of every test file.
- Do not paste API Hashes, OTPs, 2FA passwords, QR tokens, session files, or logs containing secrets into GitHub or chat.
- Keep Microsoft Defender and SmartScreen enabled. Do not run an installer whose origin or checksum you cannot verify.
- Install only the documented Dokany 2.x v2.3.1.1000 runtime for this DokanNet 2.x adapter.

## A. Windows installation

- [ ] Confirm Windows 11 x64 and Node/.NET build prerequisites when building from source.
- [ ] Install the official Dokany 2.x runtime.
- [ ] Install OVDT-DRIVE using the verified Setup artifact.
- [ ] Launch from the Start menu and confirm the dashboard opens without an unexpected elevation prompt.
- [ ] Confirm app version and Windows architecture in the app information.

## B. Telegram authentication

- [ ] Complete phone-number sign-in and login-code verification.
- [ ] Complete QR sign-in using Telegram's official Linked Devices flow.
- [ ] Verify the 2-step verification prompt if enabled on the test account.
- [ ] Cancel an in-progress login and confirm no partial session is saved.
- [ ] Close and reopen OVDT-DRIVE; confirm a valid encrypted session reconnects.
- [ ] Disconnect and confirm local session removal; separately revoke the device from Telegram Settings → Devices if required.

## C. File operations

Use harmless sample files with known byte sizes and SHA-256 hashes.

- [ ] Select the test storage chat and verify the expected file list.
- [ ] Upload a small file and compare the Telegram message/file size.
- [ ] Download it to a chosen folder and compare SHA-256.
- [ ] Delete only a test message sent by the signed-in account after confirming the UI warning.
- [ ] Verify another user's message cannot be deleted through the app.
- [ ] Pin a small file offline, disconnect the network, and verify the local copy opens.
- [ ] Remove the offline pin and verify the Telegram original remains available.
- [ ] Verify transfer history shows the outcome without exposing local absolute paths or credentials.

## D. Virtual drive

- [ ] Mount an unused drive letter and confirm it appears in File Explorer.
- [ ] Browse directories and inspect file sizes and timestamps.
- [ ] Open a small file and compare its bytes/hash with the original.
- [ ] Test seeking and repeated reads at the beginning, middle, and end of a larger file.
- [ ] Test a zero-byte file and EOF behavior.
- [ ] Confirm write, rename, and delete operations through the mounted drive are rejected (the drive is read-only).
- [ ] Try an occupied drive letter and confirm mount is rejected safely.
- [ ] Change the drive letter/volume label while unmounted, remount, and verify File Explorer reflects the new settings.
- [ ] Unmount normally, close the app, and restart Windows; confirm no stale mount remains.

## E. Network interruption and recovery

- [ ] Interrupt a test download briefly and confirm only transient errors are retried.
- [ ] Confirm incomplete temporary files are removed after failed attempts.
- [ ] Restore the network and retry the download; compare final file size/hash.
- [ ] Confirm upload is not automatically retried after an ambiguous timeout, avoiding duplicate Telegram messages.
- [ ] Trigger a Telegram rate-limit/FloodWait condition only with conservative test activity; confirm the app does not retry in a tight loop.

## F. Evidence to record (without secrets)

Record Windows version, OVDT-DRIVE version, Dokany version, test file sizes, pass/fail, and sanitized error text. Never attach API credentials, login codes, QR tokens, session files, private chat contents, or full unsanitized logs.

## Release sign-off

A stable release requires all applicable checks above to pass, review of dependency/license findings, a trusted code-signed Windows build, and a published release with checksums and SBOM. Google Drive and OneDrive are separate future integrations and are not covered by this checklist.
