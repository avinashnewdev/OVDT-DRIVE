# Telegram setup for OVDT-DRIVE maintainers

## User experience

The distributed Windows app uses QR sign-in only. End users do not enter Telegram API ID, API Hash, or phone number. They choose **Connect Telegram**, scan the QR code from Telegram → Settings → Devices → Link Desktop Device, and approve the login. If Telegram 2-step verification is enabled, Telegram may still ask for that account password inside the app.

## One-time maintainer setup

Telegram's MTProto client requires an application API ID and API Hash. QR is the account-login method; it does not replace those application credentials.

1. Create or use the Telegram application credentials from https://my.telegram.org.
2. In the GitHub repository, open **Settings → Secrets and variables → Actions → New repository secret**.
3. Add:
   - `OVDT_TELEGRAM_API_ID` — a positive numeric API ID.
   - `OVDT_TELEGRAM_API_HASH` — exactly 32 hexadecimal characters.
4. Run the **Windows desktop build** workflow. The workflow validates both secrets and generates a git-ignored configuration file during packaging. The configuration is included in the desktop app so end users do not need to enter it.

**The Windows workflow fails before packaging if either secret is missing or has an invalid format.** It will not create a demo-only installer with Telegram sign-in disabled. This validation checks presence and format; a successful build does not by itself prove that Telegram accepts the credentials or that QR sign-in works with a real account. Do not add credentials to source files, commits, README, issue comments, or logs.

For local development builds, follow [the Windows build guide](BUILDING.md) and use the documented local configuration process. Do not commit the generated configuration file.

## Security notes

- These are app-wide Telegram client credentials, not a user's Telegram password or session.
- A desktop package can be inspected, so an API Hash embedded in a distributable should not be treated as a server-side secret. Use a dedicated backend/proxy if the project later needs stronger centralized control, abuse monitoring, or credential rotation without rebuilding.
- User authorization sessions remain in the existing Windows-backed encrypted session store and are never sent to the renderer.
- Users should never share Telegram OTPs, 2-step passwords, or session files.
