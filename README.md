# OVDT-DRIVE

**Your personal cloud drive on Windows, using your Telegram account as the first storage provider.**

OVDT-DRIVE lets you browse files stored in a selected Telegram chat or channel from a drive letter in Windows (for example, `R:\\`). It reads file parts when needed instead of intentionally downloading every complete file before streaming.

> **Important:** Version 0.1.0 is an experimental preview, not a finished production product. The Windows installer was built by GitHub Actions, but real-world Windows 11 installation, Telegram account behaviour, and virtual-drive playback still need testing on different PCs. Keep another copy of important files.

---

## 1. Quick links

| What you need | Link |
|---|---|
| Download the Windows build | [Open Windows build and its Artifacts](https://github.com/avinashnewdev/OVDT-DRIVE/actions/runs/48036376294) |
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

- **QR code:** choose **Scan QR code**, enter your Telegram API ID and API Hash, then scan the short-lived code from Telegram on your phone under **Settings → Devices → Link Desktop Device**.
- **Phone number:** choose **Use phone number**, enter the international-format number, and complete the Telegram login code and 2-step verification prompts if requested.

The QR token is generated and displayed locally by the desktop app. It is not sent to a third-party QR website. API credentials and the resulting session are stored together only through Windows-backed Electron safeStorage. If OS-backed encryption is unavailable, sign-in fails closed instead of writing secrets in plaintext or using a locally stored fallback key.

Never share your API Hash, login code, 2-step verification password, QR token, or session file. The GitHub Pages preview cannot perform Telegram sign-in.

## 3. Download the Windows app

1. Open the [Windows build page](https://github.com/avinashnewdev/OVDT-DRIVE/actions/runs/48036376294).
2. Scroll down to **Artifacts**.
3. Click **OVDT-DRIVE-Windows** to download the ZIP file. GitHub may ask you to sign in.
4. Open your **Downloads** folder.
5. Right-click the ZIP file and choose **Extract All**.
6. Click **Extract**, then open the new extracted folder.

You should see these two choices:

- `OVDT-DRIVE-0.1.0-Setup-x64.exe` — normal installation; recommended for most people.
- `OVDT-DRIVE-0.1.0-Portable-x64.exe` — runs without normal installation; use only if you know where you want to keep the file.

Choose only one. Most users should choose the **Setup** file.

**Download expiry:** The linked build was created on 8 December 2026. Its GitHub Actions artifact is scheduled to expire on 22 December 2026. If it is no longer available, check [Releases](https://github.com/avinashnewdev/OVDT-DRIVE/releases) or the [Actions page](https://github.com/avinashnewdev/OVDT-DRIVE/actions) for a newer successful Windows build.

## 4. Install OVDT-DRIVE

1. Open the extracted folder.
2. Double-click `OVDT-DRIVE-0.1.0-Setup-x64.exe`.
3. If Windows asks whether the app may make changes, continue only if you are sure you opened the OVDT-DRIVE installer you downloaded.
4. Follow the installer screens. Keep the suggested options unless you have a reason to change them.
5. When installation finishes, open **OVDT-DRIVE** from the Desktop shortcut or Windows Start menu.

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
6. Copy **App api_id** and **App api_hash**.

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
| Change drive letter and File Explorer volume name | Implemented; requires unmount/remount; real Windows test pending |\n| Automatic session restore and bounded download retries | Implemented; real Telegram network testing pending |\n| Transfer history and explicit offline pins | Implemented; local disk usage is user-controlled |\n| Google Drive / OneDrive connectors | Planned; not available in this build |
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
