# OVDT-DRIVE

**Your personal cloud drive on Windows, using your Telegram account as the first storage provider.**

OVDT-DRIVE lets you browse files stored in a selected Telegram chat or channel from a drive letter in Windows (for example, `R:\\`). It reads file parts when needed instead of intentionally downloading every complete file before streaming.

> **Important:** Version 0.1.0 is an experimental preview, not a finished production product. The Windows installer and portable executable have now built successfully in GitHub Actions (Run #86), and the artifact upload is complete. Real-world Windows 11 installation, Telegram account behaviour, Dokany mounting, and virtual-drive playback still need testing on a physical PC. Keep another copy of important files.

---

## 1. Quick links

| What you need | Link |
|---|---|
| **Latest verified Windows build (Run #86)** | [Download OVDT-DRIVE-Windows from GitHub Actions](https://github.com/avinashnewdev/OVDT-DRIVE/actions/runs/48704596072) |
| All project releases | [OVDT-DRIVE Releases](https://github.com/avinashnewdev/OVDT-DRIVE/releases) |
| Project home and source code | [GitHub repository](https://github.com/avinashnewdev/OVDT-DRIVE) |
| Browser design preview | [Open OVDT-DRIVE preview](https://avinashnewdev.github.io/OVDT-DRIVE/) |
| Get Telegram API ID and API Hash | [Telegram API website](https://my.telegram.org) |
| Required Windows drive support | [Dokany 2.3.1.1000 official release](https://github.com/dokan-dev/dokany/releases/tag/v2.3.1.1000) |
| Developer build instructions | [Windows build guide](docs/BUILDING.md) |
| Report a problem | [GitHub Issues](https://github.com/avinashnewdev/OVDT-DRIVE/issues) |

The browser preview is only a design preview. It cannot connect to Telegram. You need the Windows desktop app for Telegram and virtual-drive features.

## 2. What you need

- Windows 11, 64-bit.
- An internet connection.
- A Telegram account that you can sign in to.
- Dokany **2.x, version 2.3.1.1000**, installed before mounting a drive.
- The OVDT-DRIVE Windows app downloaded from the GitHub Actions link above.

**Do not install Dokany 3.x for this version.** This app uses a DokanNet 2.x adapter. If Dokany is already installed, do not install it again unless the app says it is missing.

### Telegram sign-in options

The Windows desktop app supports two Telegram sign-in methods:

- **QR code:** choose **Connect Telegram**, then scan the short-lived code from Telegram on your phone under **Settings → Devices → Link Desktop Device**. End users do not enter API ID, API Hash, or phone number; the app publisher configures Telegram app credentials once for each distributed build.
- **Phone number:** choose **Use phone number**, enter the international-format number, and complete the Telegram login code and 2-step verification prompts if requested.

The QR token is generated and displayed locally by the desktop app. It is not sent to a third-party QR website. The user's Telegram authorization session is stored using Windows-backed Electron safeStorage. Publisher-managed API ID/API Hash are packaged as app configuration and must not be treated as server-side secrets. If OS-backed encryption is unavailable, sign-in fails closed instead of writing secrets in plaintext or using a locally stored fallback key.

Never share your API Hash, login code, 2-step verification password, QR token, or session file. The GitHub Pages preview cannot perform Telegram sign-in.

## 3. Download the Windows app

**Latest verified build — 11 December 2026**

- Workflow run: [Windows desktop build #86](https://github.com/avinashnewdev/OVDT-DRIVE/actions/runs/48704596072)
- Source branch: `main`
- Commit: `6293df2e5d9492cf0599e190a53198eee9993494`
- CI result: **Success** — dependency audit, desktop checks, automated tests, offline range-streaming regression, Windows installer/portable build, SBOM, checksum generation, and artifact upload all passed.
- Artifact name: `OVDT-DRIVE-Windows` (approximately 460 MiB)
- Artifact SHA-256: `75493ac6aa00a32034592cc814543532c40b505acdb6a842e34a93c258afd676`
- Artifact expiry shown by GitHub: **25 December 2026**. Download it before expiry.

### Download this already-built version

1. Open the [verified Windows build #86](https://github.com/avinashnewdev/OVDT-DRIVE/actions/runs/48704596072).
2. Sign in to GitHub if prompted.
3. Scroll to the **Artifacts** section near the bottom of the run page.
4. Click **OVDT-DRIVE-Windows** to download the ZIP. Do not click **Re-run jobs**; the successful artifact is already available.
5. Extract the ZIP to a normal folder, such as Downloads or Desktop.
6. Inside the extracted folder, keep `SHA256SUMS.txt` and `npm-sbom.json` with the installer. Verify the installer checksum before running it.

### If the artifact has expired

Open the [Windows desktop build workflow](https://github.com/avinashnewdev/OVDT-DRIVE/actions/workflows/windows-build.yml), choose **Run workflow** on `main`, and wait for a green successful run. Open that run and download its `OVDT-DRIVE-Windows` artifact. Each workflow artifact is temporary (currently retained for 14 days). A durable public download requires a separately published GitHub Release; do not assume an Actions artifact is a permanent release asset.

The ZIP contains these x64 files for version `0.1.0`:

- `OVDT-DRIVE-0.1.0-Setup-x64.exe` — normal Windows installer (recommended).
- `OVDT-DRIVE-0.1.0-Portable-x64.exe` — portable app; run it from an extracted folder. It does not install a Start Menu/Desktop shortcut.
- `SHA256SUMS.txt` — SHA-256 checksums for files in the build output.
- `npm-sbom.json` — software bill of materials.

A successful CI build is not proof of real-PC compatibility or a code-signed/production-certified release.

## 4. Install OVDT-DRIVE

1. Make sure you have installed **Dokany 2.3.1.1000 (2.x)** first (see [Requirements](#2-what-you-need)). Restart Windows if the Dokany installer requests it.
2. Open the folder where you extracted `OVDT-DRIVE-Windows`.
3. (Recommended) Verify the installer hash against the matching line in `SHA256SUMS.txt`. In PowerShell, run `Get-FileHash .\\OVDT-DRIVE-0.1.0-Setup-x64.exe -Algorithm SHA256` and compare the `Hash` value with the `OVDT-DRIVE-0.1.0-Setup-x64.exe` entry in `SHA256SUMS.txt`. Do not run the file if the hashes differ.
4. Double-click `OVDT-DRIVE-0.1.0-Setup-x64.exe`.
5. If Windows asks whether the app may make changes, continue only if the filename and checksum match the downloaded build.
6. Follow the installer screens. You can change the installation folder; keep the suggested options if unsure.
7. When installation finishes, open **OVDT-DRIVE** from the Desktop shortcut or Windows Start menu.

### Use the portable version instead

If you do not want a normal installation, run `OVDT-DRIVE-0.1.0-Portable-x64.exe` from the extracted folder. Keep the folder together and do not delete it while using the app. The portable build does not create the normal installer shortcuts. Dokany is still a separate prerequisite for mounting the virtual drive.

### Windows security warning

This preview build is not code-signed yet. Windows SmartScreen may show an unknown-publisher warning. **Do not turn off SmartScreen or Microsoft Defender, and do not bypass a warning if you are unsure about the file.** Wait for a signed release or ask the project owner to verify the download and checksum.

The OVDT-DRIVE installer does **not** install the Dokany driver. Dokany must be installed separately.

## 5. Connect your Telegram account

You need your own Telegram API details. These are different from your phone number and Telegram login code.

### Part A — Get API ID and API Hash

1. Open [my.telegram.org](https://my.telegram.org).
2. Sign in with your Telegram phone number.
3. Enter the login code Telegram sends to your Telegram account.
4. Open **API development tools**.
5. If asked to create an application, complete the form.
6. The app publisher obtains **App api_id** and **App api_hash** and configures them as the repository Actions secrets `OVDT_TELEGRAM_API_ID` and `OVDT_TELEGRAM_API_HASH`. End users skip this step and only scan the QR code.

Keep the API Hash private. Do not post it in GitHub, screenshots, comments, or messages to other people.

### Part B — Sign in inside OVDT-DRIVE

1. Open OVDT-DRIVE.
2. Choose **Connect Telegram**.
3. Enter your API ID, API Hash, and phone number in the app.
4. Follow the login prompts shown inside the app.
5. Enter the Telegram login code in the app when asked.
6. If your Telegram account uses two-step verification, enter that password only in the app's password prompt.

**Never send your API Hash, Telegram password, login code (OTP), or session information to anyone.** Never paste these secrets into a GitHub issue.

The app is designed to save its Telegram session using Windows-backed secure storage. If secure storage is unavailable, it should fail rather than save the session as plain text.

## 6. Choose your Telegram file collection

After signing in:

1. Choose the Telegram chat or channel you want to use for your files.
2. Select it as the storage location in the app.
3. The app will show supported document and media messages from that chat.

A Telegram chat or channel acts as a **file collection**. It does not become a normal folder tree. Creating virtual folders and renaming files are not available in this version.

Only choose a chat or channel where you understand who can see its contents. Normal Telegram cloud chats are not end-to-end encrypted in the same way as Secret Chats.

## 7. Upload, browse, open, and download

### Upload a file

1. Open the selected chat or channel in OVDT-DRIVE.
2. Choose **Upload**.
3. Select a file from your computer.
4. Wait for the upload progress to finish.

Uploads are sent as Telegram messages in the selected chat or channel.

### Show the cloud drive in Windows

1. In OVDT-DRIVE, choose **Mount Drive**.
2. Choose an unused drive letter from **D:** to **Z:**. For example, choose **R:** if R: is not already in use.
3. Confirm the mount action.
4. Open **File Explorer → This PC**.
5. Find the new drive letter.

If the letter is already being used, unmount and choose another unused letter.

### Open a video or file

Open the mounted drive in File Explorer and double-click a file, or open it from a media player that supports its file type. Streaming and seeking depend on the player, file format, internet connection, and the experimental Windows adapter. Playback has not been verified on every Windows PC.

### Save a complete file for offline use

1. Return to OVDT-DRIVE.
2. Select the file.
3. Choose **Download**.
4. Select the folder where you want the complete file saved.
5. Wait for the download to finish.

This action saves a complete copy to the location you choose. You can then open it without an internet connection.

### Pin a file for offline use

1. In **My Drive**, choose **Pin offline** on a file.
2. OVDT checks available disk space and downloads a complete local copy into its app data folder.
3. Open **Offline files** in the sidebar to see pinned copies.
4. Choose **Remove** to delete only the local pinned copy. The Telegram original remains untouched.

Offline pins intentionally use local disk space. They are separate from the RAM-only streaming cache; pin only files you want available without an internet connection.

## 8. Does streaming fill C: or D:?

OVDT-DRIVE is designed to read only the requested parts of a file instead of saving a complete video to C: or D: first.

In version 0.1.0:

- The Windows adapter reads data in **512 KiB blocks**.
- It uses a **64 MiB RAM-only cache** for recently read data.
- OVDT-DRIVE does not save its streamed file chunks as a permanent full-file cache in a C: or D: folder.
- Windows and your media player may still create their own temporary files or caches.
- Streaming needs an internet connection.
- **Zero local storage use cannot be promised.** Some memory and temporary buffering are normal.

For offline playback, use the app's **Download** action and choose where to save the file.

## 9. Safely disconnect the drive

1. Return to OVDT-DRIVE.
2. Choose **Unmount**.
3. Wait for the unmount to finish.
4. Open **This PC** and check that the drive letter is no longer shown.

Closing OVDT-DRIVE also attempts a graceful unmount. It is better to choose **Unmount** first.

## Drive and sync settings

In the Windows desktop app, open **Settings** to configure:

- **Automatic sync:** refreshes the selected Telegram chat's file list while OVDT-DRIVE is open and that chat is selected. Choose 1, 5, 15, 30, or 60 minutes; the default is off and 15 minutes.
- **Sync now:** requests an immediate refresh. Auto sync refreshes the file index; it does not download full files or mirror the entire Telegram account.
- **Drive letter:** choose an available Windows letter from D: to Z:. If a letter is occupied, Windows mount will be rejected; unmount before changing the configured letter.
- **Drive name:** set the volume label shown in File Explorer (maximum 32 characters). The new label and letter take effect on the next mount.

Settings are stored locally as non-secret app preferences. Telegram credentials and session data remain in the separate Windows-backed encrypted session store. Scheduled sync runs only while the desktop app is running, Telegram is connected, and a storage chat is selected; it is not a Windows background service.

Transfer reliability:
- The app automatically attempts to restore an encrypted Telegram session when it starts. The Telegram client also has bounded connection retries.
- Interrupted downloads are retried up to two additional times only for recognized transient network failures. Partial temporary files are removed before retry.
- Uploads are not blindly retried because a timeout can happen after Telegram accepted the upload, which could create duplicates.
- The **Recent** page stores the last 100 transfer records locally. It records file names, sizes, status, and timestamps, not local file paths or Telegram session secrets.

## 10. What is available in this version?

| Feature | Current state |
|---|---|
| Windows desktop dashboard | Implemented |
| Telegram sign-in flow | Implemented; real-account testing still needed |
| Browse selected chat/channel files | Implemented |
| Upload files to selected chat/channel | Implemented |
| Download a selected file to a chosen folder | Implemented |
| Delete your own uploaded messages after confirmation | Implemented |
| Mount a Windows virtual drive | Implemented in the app; real-PC testing still needed |
| Auto sync interval and manual refresh | Implemented; live Telegram timing still needs Windows/account testing |
| Change drive letter and File Explorer volume name | Implemented; requires unmount/remount; real Windows test pending |
| Automatic session restore and bounded download retries | Implemented; real Telegram network testing pending |
| Transfer history and explicit offline pins | Implemented; local disk usage is user-controlled |
| Google Drive / OneDrive connectors | Planned; not available in this build |
| Read-only virtual drive | Implemented |
| Partial/range-based file reads | Implemented in the core |
| Permanent full-file streaming cache on C: or D: | Not used by OVDT-DRIVE's current streaming cache |
| Drag/drop writes into the mounted drive | Not supported; drive is read-only |
| Rename files and create virtual folders | Not available yet |
| Guaranteed playback in every media player | Not verified |
| Infinity Player integration | Not available yet |

## 11. Troubleshooting

### The app does not open
- Restart Windows once and try again.
- Open it from the Start menu.
- Do not disable security protection to get past a warning. Verify the installer first.

### Telegram login does not work
- Check that your phone number includes the correct country code.
- Check your API ID and API Hash at [my.telegram.org](https://my.telegram.org).
- Use the newest login code and enter it only in OVDT-DRIVE.
- If two-step verification is enabled, enter its password only in the app.

### Mount Drive fails
- Check that Dokany **2.3.1.1000 (2.x)** is installed.
- Do not use Dokany 3.x with this app version.
- Restart Windows if Dokany was just installed.
- Choose a drive letter that is not already in use.
- If it still fails, copy the error text (remove phone numbers, API details, codes, and private information) and report it in [GitHub Issues](https://github.com/avinashnewdev/OVDT-DRIVE/issues).

### The drive is empty or a file will not open
- Check that the correct Telegram chat or channel is selected.
- Check your internet connection.
- Try a small test file first.
- Remember that the current drive is read-only.

### A video does not play smoothly
- Try a smaller file or another media player.
- Check your internet connection.
- Seeking and playback depend on the media player and file format. Windows integration is still experimental.

## 12. Privacy and safety

- Keep your API Hash, Telegram password, login code (OTP), and session data private.
- Never put secrets in GitHub issues, source code, screenshots, or chat messages.
- Only use Telegram chats/channels whose membership and access you understand.
- Normal Telegram cloud chats are not end-to-end encrypted like Secret Chats.
- Keep a separate backup of important files. This project is not a guaranteed backup service.
- Telegram account limits, internet speed, and service changes may affect use.
- The mounted drive is read-only. Use the app's own Upload and Download actions.

## 13. For developers

Most users do **not** need Node.js, .NET, VS Code, or terminal commands. Use the Windows installer in section 4.

Developers who want to run or build the project from source should follow the [Windows build guide](docs/BUILDING.md).

Other project documents:
- [Architecture](docs/ARCHITECTURE.md)
- [Technical decisions](docs/TECHNICAL_DECISIONS.md)
- [Session security](docs/SESSION_SECURITY.md)
- [Security policy](docs/SECURITY.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)
- [Development roadmap](docs/ROADMAP.md)

## License

License selection is pending. Until a license is added, all rights are reserved by the repository owner. Do not assume the code is open for reuse.


## Telegram sign-in setup

Users only scan a QR code; API ID and API Hash are configured once by the app maintainer. See [Telegram setup for maintainers](docs/TELEGRAM_SETUP.md).
