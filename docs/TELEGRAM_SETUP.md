# Telegram setup for OVDT-DRIVE maintainers

## User experience

The Windows app uses QR sign-in only. End users do not enter Telegram API ID, API Hash, or phone number. They choose **Connect Telegram**, scan the QR code from Telegram → Settings → Devices → Link Desktop Device, and approve the login. If Telegram 2-step verification is enabled, Telegram may still ask for that account password inside the app.

## One-time maintainer setup

Telegram's MTProto client still requires an application API ID and API Hash. QR is the account-login method; it does not replace those application credentials.

1. Create or use the Telegram application credentials from https://my.telegram.org.
2. In the GitHub repository, open **Settings → Secrets and variables → Actions → New repository secret**.
3. Add:
   - `OVDT_TELEGRAM_API_ID` — numeric API ID.
   - `OVDT_TELEGRAM_API_HASH` — 32-character API Hash.
4. Trigger the **Windows desktop build** workflow again. The workflow writes a generated, git-ignored config file only during packaging. It is included in the app package so users do not need to configure it.

If either secret is missing, the build still completes for development/testing, but Telegram sign-in is disabled and the UI explains that the build is not configured. Do not add credentials to source files, commits, README, issue comments, or logs.

## Security notes

- These are app-wide Telegram client credentials, not a user's Telegram password or session.
- A desktop package can be inspected, so an API Hash embedded in a distributable should not be treated as a server-side secret. Use a dedicated backend/proxy if the project later needs stronger centralized control, abuse monitoring, or credential rotation without rebuilding.
- User authorization sessions remain in the existing Windows-backed encrypted session store and are never sent to the renderer.
- Users should never share Telegram OTPs, 2-step passwords, or session files with anyone.
