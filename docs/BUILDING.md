# Building and testing OVDT-DRIVE

## Prerequisites

- Windows 11 x64
- Node.js 22.12 or newer and npm
- .NET 8 SDK
- Dokany 2.x runtime v2.3.1.1000 (required only for mounting)

Install the official Dokany 2.x runtime from the [v2.3.1.1000 release](https://github.com/dokan-dev/dokany/releases/tag/v2.3.1.1000). Do not use a Dokany 3.x runtime with the current DokanNet 2.x binding.

## Run the desktop developer build

From the repository root in PowerShell:

```powershell
npm install
npm audit fix --audit-level=high
npm audit --audit-level=high
dotnet run --project src/OVDT.Sandbox/OVDT.Sandbox.csproj -c Release
npm run build:drivefs
npm start
```

The .NET sandbox command runs the offline range-streaming and LRU-cache regression checks. `npm audit fix --audit-level=high` applies non-breaking fixes to the locally generated dependency lockfile; review and commit the generated `package-lock.json` before sharing a build. Do not use `npm audit fix --force`. The app then opens the dashboard. Choose **Connect Telegram**, enter your own API ID, API Hash, and phone number, then complete the in-app login-code / 2-step verification prompts. API credentials are available from [my.telegram.org](https://my.telegram.org).

After login, choose a Telegram chat or channel as the storage root. The app lists document/media messages and supports uploading selected files to that chat. Use **Download** on a file to stream it to a local path you choose; this is an explicit full download for offline use, separate from virtual-drive streaming.

## Mount the read-only virtual drive

Select **Mount Drive** and choose an unused drive letter from D: through Z:. The current filesystem adapter is read-only. It fetches file data by bounded HTTP byte ranges through an authenticated loopback-only bridge; it does not download whole files to C: or D:.

To stop the mount, use **Unmount** in the app or unmount the drive from Windows Explorer. Closing OVDT-DRIVE also attempts a graceful unmount.

## Build Windows installer and portable package

```powershell
npm run build:win
```

Artifacts are written to `release/`. The current installer does not bundle the Dokany driver; install the official runtime separately. Manual workflow builds may remain unsigned when no certificate is configured. Tagged release builds are blocked unless repository secrets `WINDOWS_CERTIFICATE` (PFX file or supported certificate link) and `WINDOWS_CERTIFICATE_PASSWORD` are configured; this prevents publishing an unsigned tagged release. The Windows workflow also attaches a CycloneDX npm dependency SBOM and SHA-256 checksums to its build artifact.

## Important limitations

- The browser/GitHub Pages preview is design-only and cannot sign in to Telegram.
- Telegram chats are file collections, not native folder trees.
- Uploads are Telegram messages. Manual downloads stream directly to a temporary file beside the selected destination and rename it into place only after size verification. The app can delete only messages sent by the signed-in account after confirmation. Rename and virtual folders are not implemented.
- The mounted drive is read-only. Do not expect drag/drop writes into the drive.
- The project is experimental and has not completed real-account or Windows 11 integration testing.
- Maintain an independent backup for important data. Telegram cloud storage is not an end-to-end encrypted backup service.

Never put Telegram API hashes, OTPs, passwords, session strings, or tokens in GitHub issues, source files, or chat messages.
