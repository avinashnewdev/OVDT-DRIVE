const { app, BrowserWindow, ipcMain, safeStorage, dialog } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { spawn } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const { pathToFileURL } = require("node:url");

let mainWindow;
let sessionStore;
let telegramClient = null;
let telegramDialogs = new Map();
let activeTelegramProvider = null;
let activeRangeCache = null;
let selectedChatKey = null;
let activeChatEntity = null;
let localBridge = null;
let driveProcess = null;
let mountedDrivePoint = null;
let transferInProgress = false;
let transferFinishedPromise = Promise.resolve();
let resolveTransferFinished = null;
const pendingAuthPrompts = new Map();
let qrLoginAbortController = null;
let loginInProgress = false;
let loginCancelled = false;
let appSettingsPath = null;
let autoSyncTimer = null;
let syncInProgress = false;
let lastSyncAt = null;
let transferHistoryPath = null;
let offlinePinsDirectory = null;
let offlinePinsIndexPath = null;
function readTransferHistory() {
  try {
    const parsed = JSON.parse(fs.readFileSync(transferHistoryPath, "utf8"));
    return Array.isArray(parsed) ? parsed.slice(0, 100) : [];
  } catch { return []; }
}
function readOfflinePins() {
  try {
    const parsed = JSON.parse(fs.readFileSync(offlinePinsIndexPath, "utf8"));
    return Array.isArray(parsed) ? parsed.filter(item => item && typeof item.fileName === "string" && path.basename(item.fileName) === item.fileName).slice(0, 500) : [];
  } catch { return []; }
}
function writeOfflinePins(items) {
  const temporaryPath = offlinePinsIndexPath + ".tmp";
  fs.writeFileSync(temporaryPath, JSON.stringify(items.slice(0, 500), null, 2), { mode: 0o600 });
  fs.renameSync(temporaryPath, offlinePinsIndexPath);
}
function recordTransfer(entry) {
  if (!transferHistoryPath) return;
  const history = readTransferHistory();
  history.unshift({
    id: randomUUID(),
    kind: entry.kind === "upload" ? "upload" : "download",
    name: String(entry.name || "File").slice(0, 255),
    size: Number.isSafeInteger(entry.size) && entry.size >= 0 ? entry.size : 0,
    status: entry.status === "success" ? "success" : "failed",
    timestamp: Date.now()
  });
  const temporaryPath = transferHistoryPath + ".tmp";
  fs.writeFileSync(temporaryPath, JSON.stringify(history.slice(0, 100)), { mode: 0o600 });
  fs.renameSync(temporaryPath, transferHistoryPath);
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("ovdt:transfer-history", history.slice(0, 100));
}

const DEFAULT_APP_SETTINGS = Object.freeze({ autoSync: false, syncIntervalMinutes: 15, driveLetter: "Z", driveName: "OVDT Cloud" });
const ALLOWED_SYNC_INTERVALS = new Set([1, 5, 15, 30, 60]);
function readAppSettings() {
  try {
    const value = JSON.parse(fs.readFileSync(appSettingsPath, "utf8"));
    return { autoSync: value.autoSync === true, syncIntervalMinutes: ALLOWED_SYNC_INTERVALS.has(Number(value.syncIntervalMinutes)) ? Number(value.syncIntervalMinutes) : 15,
      driveLetter: /^[D-Z]$/.test(String(value.driveLetter || "").toUpperCase()) ? String(value.driveLetter).toUpperCase() : "Z",
      driveName: typeof value.driveName === "string" && value.driveName.trim() ? value.driveName.trim().slice(0, 32) : "OVDT Cloud" };
  } catch { return { ...DEFAULT_APP_SETTINGS }; }
}
function writeAppSettings(value) {
  const temporaryPath = appSettingsPath + ".tmp";
  fs.writeFileSync(temporaryPath, JSON.stringify(value, null, 2), { mode: 0o600 });
  fs.renameSync(temporaryPath, appSettingsPath);
}
function sendSyncStatus(payload) { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("ovdt:sync-status", payload); }
async function performAutoSync(reason = "scheduled") {
  if (!activeTelegramProvider || !telegramClient || syncInProgress) return { skipped: true };
  syncInProgress = true; sendSyncStatus({ state: "syncing", reason, lastSyncAt });
  try { const entries = await activeTelegramProvider.list(); lastSyncAt = Date.now(); sendSyncStatus({ state: "success", reason, lastSyncAt, entries }); return { entries, lastSyncAt }; }
  catch (error) { sendSyncStatus({ state: "error", reason, lastSyncAt, message: error?.message || "Sync failed." }); throw error; }
  finally { syncInProgress = false; }
}
function scheduleAutoSync() {
  if (autoSyncTimer) clearInterval(autoSyncTimer); autoSyncTimer = null;
  const settings = readAppSettings();
  if (settings.autoSync && activeTelegramProvider && telegramClient) {
    autoSyncTimer = setInterval(() => { void performAutoSync("scheduled").catch(() => {}); }, settings.syncIntervalMinutes * 60 * 1000);
    autoSyncTimer.unref?.();
  }
}

function rejectPendingAuthPrompts(error) {
  for (const pending of pendingAuthPrompts.values()) pending.reject(error);
  pendingAuthPrompts.clear();
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 900,
    minHeight: 640,
    backgroundColor: "#e9e9eb",
    title: "OVDT-DRIVE",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      webviewTag: false,
      devTools: !app.isPackaged
    }
  });
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  const rendererPath = path.join(__dirname, "..", "index.html");
  const rendererUrl = pathToFileURL(rendererPath).href;
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (url !== rendererUrl) event.preventDefault();
  });
  mainWindow.webContents.on("will-redirect", (event, url) => {
    if (url !== rendererUrl) event.preventDefault();
  });
  mainWindow.loadFile(rendererPath);
  mainWindow.on("closed", () => { mainWindow = null; });
}

function beginTransfer() {
  transferInProgress = true;
  transferFinishedPromise = new Promise(resolve => { resolveTransferFinished = resolve; });
}

function endTransfer() {
  transferInProgress = false;
  if (resolveTransferFinished) resolveTransferFinished();
  resolveTransferFinished = null;
  transferFinishedPromise = Promise.resolve();
}

function assertMainWindow(event) {
  if (!mainWindow || event.sender !== mainWindow.webContents) {
    throw new Error("Untrusted IPC sender");
  }
}

function requestAuthInput(promptType) {
  if (!mainWindow || mainWindow.isDestroyed()) return Promise.reject(new Error("App window is closed"));
  const requestId = randomUUID();
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      pendingAuthPrompts.delete(requestId);
      reject(new Error("Authentication prompt timed out"));
    }, 180000);
    pendingAuthPrompts.set(requestId, {
      resolve: value => { clearTimeout(timeout); resolve(value); },
      reject: error => { clearTimeout(timeout); reject(error); }
    });
    mainWindow.webContents.send("ovdt:telegram-auth-prompt", { requestId, promptType });
  });
}

function parseSavedSession(raw) {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!Number.isSafeInteger(parsed.apiId) || typeof parsed.apiHash !== "string" ||
        typeof parsed.session !== "string" || !parsed.session) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function createTelegramClient(saved) {
  const { TelegramClient } = await import("teleproto");
  const { StringSession } = await import("teleproto/sessions");
  return new TelegramClient(new StringSession(saved.session), saved.apiId, saved.apiHash, {
    connectionRetries: 5,
    maxConcurrentDownloads: 3,
    downloadPool: {
      poolSize: 2,
      workers: 2,
      requestDeadlineMs: 60000
    }
  });
}

app.whenReady().then(async () => {
  const { EncryptedSessionStore } = await import("../src/security/encrypted-session-store.js");
  sessionStore = new EncryptedSessionStore({
    filePath: path.join(app.getPath("userData"), "telegram-session.bin"),
    safeStorage
  });
  transferHistoryPath = path.join(app.getPath("userData"), "transfer-history.json");
  offlinePinsDirectory = path.join(app.getPath("userData"), "offline-pins");
  offlinePinsIndexPath = path.join(app.getPath("userData"), "offline-pins.json");
  fs.mkdirSync(offlinePinsDirectory, { recursive: true });
  appSettingsPath = path.join(app.getPath("userData"), "app-settings.json");
  if (!fs.existsSync(appSettingsPath)) writeAppSettings({ ...DEFAULT_APP_SETTINGS });

  ipcMain.handle("ovdt:app-info", event => {
    assertMainWindow(event);
    return { name: app.getName(), version: app.getVersion(), platform: process.platform };
  });

  ipcMain.handle("app-settings:get", event => { assertMainWindow(event); return { ...readAppSettings(), lastSyncAt }; });
  ipcMain.handle("app-settings:save", (event, input) => {
    assertMainWindow(event);
    const current = readAppSettings();
    const driveLetter = String(input?.driveLetter ?? current.driveLetter).replace(/[:\\]/g, "").toUpperCase();
    const driveName = String(input?.driveName ?? current.driveName).trim();
    const syncIntervalMinutes = Number(input?.syncIntervalMinutes ?? current.syncIntervalMinutes);
    if (driveProcess && driveProcess.exitCode === null && (driveLetter !== current.driveLetter || driveName !== current.driveName)) throw new Error("Unmount the drive before changing its letter or name.");
    if (!/^[D-Z]$/.test(driveLetter)) throw new Error("Choose a drive letter from D: to Z:.");
    if (!ALLOWED_SYNC_INTERVALS.has(syncIntervalMinutes)) throw new Error("Choose a sync interval of 1, 5, 15, 30, or 60 minutes.");
    if (!driveName || driveName.length > 32 || /[<>:"\/\\|?*\x00-\x1f]/.test(driveName) || /[. ]$/.test(driveName)) throw new Error("Drive name must be 1–32 characters and cannot contain Windows volume-label characters.");
    const next = { autoSync: input?.autoSync === true, syncIntervalMinutes, driveLetter, driveName };
    writeAppSettings(next); scheduleAutoSync(); return { ...next, lastSyncAt };
  });
  ipcMain.handle("transfers:history", event => { assertMainWindow(event); return readTransferHistory(); });
  ipcMain.handle("offline-pins:list", event => {
    assertMainWindow(event);
    return readOfflinePins().map(({ fileName, name, size, pinnedAt }) => ({ fileName, name, size, pinnedAt }));
  });
  ipcMain.handle("offline-pins:remove", async (event, fileName) => {
    assertMainWindow(event);
    if (typeof fileName !== "string" || path.basename(fileName) !== fileName) throw new Error("Invalid offline pin.");
    const pins = readOfflinePins();
    const pin = pins.find(item => item.fileName === fileName);
    if (!pin) throw new Error("Offline pin not found.");
    await fs.promises.rm(path.join(offlinePinsDirectory, pin.fileName), { force: true });
    writeOfflinePins(pins.filter(item => item.fileName !== fileName));
    return readOfflinePins();
  });
  ipcMain.handle("telegram:pin-file", async (event, fileId) => {
    assertMainWindow(event);
    if (!telegramClient || !activeTelegramProvider || !activeChatEntity) throw new Error("Connect Telegram and select a storage chat first.");
    if (transferInProgress) throw new Error("Another Telegram transfer is already in progress.");
    if (typeof fileId !== "string" || !fileId.startsWith("tgmsg:")) throw new Error("Invalid Telegram file identifier.");
    const separator = fileId.lastIndexOf(":");
    const sourceChatKey = decodeURIComponent(fileId.slice(6, separator));
    const messageId = Number(fileId.slice(separator + 1));
    if (sourceChatKey !== selectedChatKey || !Number.isSafeInteger(messageId) || messageId <= 0) throw new Error("This file does not belong to the selected Telegram chat.");
    const existing = readOfflinePins().find(item => item.fileId === fileId);
    if (existing && fs.existsSync(path.join(offlinePinsDirectory, existing.fileName))) return { alreadyPinned: true, pins: readOfflinePins() };
    beginTransfer();
    let tempPath = null;
    let handle = null;
    try {
      const entry = await activeTelegramProvider.stat(fileId);
      if (!Number.isSafeInteger(entry.size) || entry.size < 0) throw new Error("Telegram returned an invalid file size.");
      const disk = await fs.promises.statfs(offlinePinsDirectory);
      const freeBytes = Number(disk.bavail) * Number(disk.bsize);
      if (freeBytes < entry.size + Math.max(16 * 1024 * 1024, Math.ceil(entry.size * 0.03))) throw new Error("Not enough free disk space to pin this file offline.");
      const messages = await telegramClient.getMessages(activeChatEntity, { ids: messageId });
      const message = messages?.[0];
      if (!message) throw new Error("The Telegram file message could not be found.");
      const safeName = path.basename(entry.name).replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").replace(/[. ]+$/g, "").slice(0, 150) || "telegram-file";
      const fileName = randomUUID().slice(0, 8) + "-" + messageId + "-" + safeName;
      const targetPath = path.join(offlinePinsDirectory, fileName);
      tempPath = targetPath + "." + randomUUID() + ".ovdt-partial";
      handle = await fs.promises.open(tempPath, "wx");
      let transferred = 0;
      for await (const part of telegramClient.iterDownload(message, { offset: 0, limit: entry.size, requestSize: 512 * 1024 })) {
        const chunk = Buffer.from(part);
        let offset = 0;
        while (offset < chunk.length) {
          const result = await handle.write(chunk, offset, chunk.length - offset, null);
          if (result.bytesWritten <= 0) throw new Error("Could not write the offline pin to disk.");
          offset += result.bytesWritten;
        }
        transferred += chunk.length;
        if (transferred > entry.size) throw new Error("Telegram returned more data than the expected file size.");
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("ovdt:telegram-download-progress", { fileName: entry.name, transferred, total: entry.size, progress: entry.size ? transferred / entry.size : 1, pinning: true });
      }
      if (transferred !== entry.size) throw new Error("The offline pin download was incomplete.");
      await handle.sync(); await handle.close(); handle = null;
      await fs.promises.rename(tempPath, targetPath); tempPath = null;
      const pins = readOfflinePins().filter(item => item.fileId !== fileId);
      pins.unshift({ fileId, fileName, name: entry.name, size: entry.size, pinnedAt: Date.now() });
      writeOfflinePins(pins);
      recordTransfer({ kind: "download", name: entry.name + " (offline pin)", size: transferred, status: "success" });
      return { alreadyPinned: false, pins: readOfflinePins() };
    } catch (error) {
      recordTransfer({ kind: "download", name: "Offline pin", size: 0, status: "failed" });
      throw error;
    } finally {
      if (handle) await handle.close().catch(() => {});
      if (tempPath) await fs.promises.rm(tempPath, { force: true }).catch(() => {});
      endTransfer();
    }
  });


  ipcMain.handle("telegram:refresh-files", async event => { assertMainWindow(event); if (!activeTelegramProvider || !telegramClient) throw new Error("Connect Telegram and select a storage chat first."); return performAutoSync("manual"); });

  ipcMain.handle("telegram:status", async event => {
    assertMainWindow(event);
    const saved = parseSavedSession(await sessionStore.load());
    return { connected: Boolean(telegramClient), saved: Boolean(saved) };
  });

  ipcMain.handle("telegram:resume", async event => {
    assertMainWindow(event);
    const saved = parseSavedSession(await sessionStore.load());
    if (!saved) throw new Error("No saved Telegram session. Connect your account first.");
    const client = await createTelegramClient(saved);
    await client.connect();
    if (!await client.checkAuthorization()) {
      await client.disconnect();
      await sessionStore.clear();
      throw new Error("Saved Telegram session is no longer authorized. Please connect again.");
    }
    telegramClient = client;
    return { connected: true };
  });

  ipcMain.handle("telegram:connect", async (event, credentials) => {
    assertMainWindow(event);
    if (loginInProgress || telegramClient) throw new Error("A Telegram login is already running or the account is connected.");
    const apiId = Number(credentials?.apiId);
    const apiHash = String(credentials?.apiHash ?? "").trim();
    const method = credentials?.method === "qr" ? "qr" : "phone";
    const phoneNumber = String(credentials?.phoneNumber ?? "").trim();
    if (!Number.isSafeInteger(apiId) || apiId <= 0) throw new Error("Enter a valid Telegram API ID.");
    if (!/^[a-fA-F0-9]{32}$/.test(apiHash)) throw new Error("Enter the 32-character API Hash from my.telegram.org.");
    if (method === "phone" && !/^\+[1-9]\d{7,14}$/.test(phoneNumber)) {
      throw new Error("Enter your phone number in international format, for example +919876543210.");
    }

    loginInProgress = true;
    loginCancelled = false;
    const controller = method === "qr" ? new AbortController() : null;
    qrLoginAbortController = controller;
    let client;
    try {
      client = await createTelegramClient({ apiId, apiHash, session: "" });
      await client.connect();
      if (loginCancelled) throw new Error("Authentication cancelled");
      if (method === "qr") {
        const qrModule = await import("qrcode");
        const QRCode = qrModule.default ?? qrModule;
        await client.signInUserWithQrCode({ apiId, apiHash }, {
          qrCode: async ({ token, expires }) => {
            if (controller.signal.aborted || !mainWindow || mainWindow.isDestroyed()) return;
            const loginUrl = "tg://login?token=" + Buffer.from(token).toString("base64url");
            const dataUrl = await QRCode.toDataURL(loginUrl, {
              width: 260, margin: 2, errorCorrectionLevel: "M",
              color: { dark: "#18181b", light: "#ffffff" }
            });
            if (!controller.signal.aborted && mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send("ovdt:telegram-qr", { dataUrl, expiresAt: Number(expires) * 1000 });
            }
          },
          password: async () => requestAuthInput("password"),
          abortSignal: controller.signal
        });
      } else {
        await client.start({
          phoneNumber: async () => phoneNumber,
          phoneCode: async () => requestAuthInput("code"),
          password: async () => requestAuthInput("password"),
          emailAddress: async () => requestAuthInput("email"),
          emailVerification: async () => requestAuthInput("email-code"),
          onError: () => {}
        });
      }

      const session = client.session.save();
      if (!session) throw new Error("Telegram did not return a session. Please try again.");
      // API credentials and authorization session are persisted only inside
      // the OS-encrypted payload. No plaintext/local-key fallback is allowed.
      await sessionStore.save(JSON.stringify({ apiId, apiHash, session }));
      telegramClient = client;
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("ovdt:telegram-qr", null);
      return { connected: true };
    } catch (error) {
      if (client) await client.disconnect().catch(() => {});
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("ovdt:telegram-qr", null);
      if (error?.name === "AbortError" || error?.message === "Authentication cancelled") {
        throw new Error("Telegram login was cancelled.");
      }
      throw new Error(error?.errorMessage || error?.message || "Telegram sign-in failed.");
    } finally {
      qrLoginAbortController = null;
      loginInProgress = false;
    }
  });

  ipcMain.handle("telegram:cancel-login", event => {
    assertMainWindow(event);
    loginCancelled = true;
    if (qrLoginAbortController) qrLoginAbortController.abort();
    rejectPendingAuthPrompts(new Error("Authentication cancelled"));
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("ovdt:telegram-qr", null);
    return { cancelled: true };
  });




  ipcMain.handle("telegram:download-file", async (event, fileId) => {
    assertMainWindow(event);
    if (!telegramClient || !activeTelegramProvider || !activeChatEntity) throw new Error("Connect Telegram and select a storage chat first.");
    if (transferInProgress) throw new Error("Another Telegram transfer is already in progress.");
    if (typeof fileId !== "string" || !fileId.startsWith("tgmsg:")) throw new Error("Invalid Telegram file identifier.");
    const separator = fileId.lastIndexOf(":");
    const sourceChatKey = decodeURIComponent(fileId.slice(6, separator));
    const messageId = Number(fileId.slice(separator + 1));
    if (sourceChatKey !== selectedChatKey || !Number.isSafeInteger(messageId) || messageId <= 0)
      throw new Error("This file does not belong to the currently selected Telegram chat.");

    beginTransfer();
    let tempPath = null;
    let handle = null;
    let complete = false;
    try {
      const entry = await activeTelegramProvider.stat(fileId);
      const selection = await dialog.showSaveDialog(mainWindow, {
        title: "Save Telegram file to this PC",
        defaultPath: entry.name
      });
      if (selection.canceled || !selection.filePath) return { cancelled: true };

      const messages = await telegramClient.getMessages(activeChatEntity, { ids: messageId });
      const message = messages?.[0];
      if (!message) throw new Error("The Telegram file message could not be found.");

      const targetPath = selection.filePath;
      let transferred = 0;
      let completedDownload = false;
      for (let attempt = 1; attempt <= 3 && !completedDownload; attempt++) {
        tempPath = path.join(path.dirname(targetPath),
          "." + path.basename(targetPath) + "." + randomUUID() + ".ovdt-partial");
        transferred = 0;
        try {
          handle = await fs.promises.open(tempPath, "wx");
          if (entry.size > 0) {
            for await (const part of telegramClient.iterDownload(message, {
              offset: 0, limit: entry.size, requestSize: 512 * 1024
            })) {
              const chunk = Buffer.from(part);
              let chunkOffset = 0;
              while (chunkOffset < chunk.length) {
                const result = await handle.write(chunk, chunkOffset, chunk.length - chunkOffset, null);
                if (result.bytesWritten <= 0) throw new Error("The download could not write more data to disk.");
                chunkOffset += result.bytesWritten;
              }
              transferred += chunk.length;
              if (transferred > entry.size) throw new Error("Telegram returned more data than the file size.");
              if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send("ovdt:telegram-download-progress", {
                  fileName: entry.name, transferred, total: entry.size,
                  progress: entry.size > 0 ? transferred / entry.size : 1, attempt, maxAttempts: 3
                });
              }
            }
          }
          if (transferred !== entry.size) throw new Error("The download was incomplete.");
          await handle.sync();
          await handle.close();
          handle = null;
          completedDownload = true;
        } catch (error) {
          if (handle) { await handle.close().catch(() => {}); handle = null; }
          if (tempPath) await fs.promises.rm(tempPath, { force: true }).catch(() => {});
          const retryable = /ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENETUNREACH|socket|network|connection.*closed|temporarily unavailable|download was incomplete/i.test(String(error?.code || "") + " " + String(error?.message || ""));
          if (!retryable || attempt === 3) throw error;
          await new Promise(resolve => setTimeout(resolve, attempt * 750));
        }
      }
      await fs.promises.rename(tempPath, targetPath);
      complete = true;
      recordTransfer({ kind: "download", name: entry.name, size: transferred, status: "success" });
      return { cancelled: false, fileName: entry.name, bytes: transferred };
    } catch (error) {
      recordTransfer({ kind: "download", name: "Download", size: 0, status: "failed" });
      throw error;
    } finally {
      if (handle) await handle.close().catch(() => {});
      if (!complete && tempPath) await fs.promises.rm(tempPath, { force: true }).catch(() => {});
      endTransfer();
    }
  });

  ipcMain.handle("telegram:delete-file", async (event, fileId) => {
    assertMainWindow(event);
    if (!telegramClient || !activeTelegramProvider || !activeChatEntity) throw new Error("Connect Telegram and select a storage chat first.");
    if (driveProcess && driveProcess.exitCode === null) throw new Error("Unmount the Windows drive before deleting a Telegram file.");
    if (transferInProgress) throw new Error("Wait for the current transfer to finish before deleting a file.");
    if (typeof fileId !== "string" || !fileId.startsWith("tgmsg:")) throw new Error("Invalid Telegram file identifier.");
    const separator = fileId.lastIndexOf(":");
    const sourceChatKey = decodeURIComponent(fileId.slice(6, separator));
    const messageId = Number(fileId.slice(separator + 1));
    if (sourceChatKey !== selectedChatKey || !Number.isSafeInteger(messageId) || messageId <= 0) {
      throw new Error("This file does not belong to the currently selected Telegram chat.");
    }
    const entry = await activeTelegramProvider.stat(fileId);
    if (entry.canDelete !== true) throw new Error("Only files sent by your own Telegram account can be deleted here.");
    await telegramClient.deleteMessages(activeChatEntity, [messageId], { revoke: true });
    const entries = await activeTelegramProvider.list();
    return { entries };
  });

  ipcMain.handle("telegram:disconnect", async event => {
    assertMainWindow(event);
    if (driveProcess && driveProcess.exitCode === null) throw new Error("Unmount the Windows drive before disconnecting Telegram.");
    if (transferInProgress) throw new Error("Wait for the current Telegram transfer to finish before disconnecting.");
    if (localBridge) {
      await localBridge.close();
      localBridge = null;
    }
    if (telegramClient) {
      await telegramClient.disconnect();
      telegramClient = null;
    }
    if (autoSyncTimer) clearInterval(autoSyncTimer);
    autoSyncTimer = null;
    activeTelegramProvider = null;
    activeRangeCache = null;
    activeChatEntity = null;
    selectedChatKey = null;
    telegramDialogs.clear();
    await sessionStore.clear();
    return { disconnected: true };
  });

  ipcMain.handle("telegram:list-dialogs", async event => {
    assertMainWindow(event);
    if (!telegramClient) throw new Error("Connect Telegram first.");
    const { dialogs } = await (async () => {
      const items = [];
      for await (const dialog of telegramClient.iterDialogs({ limit: 200 })) items.push(dialog);
      return { dialogs: items };
    })();
    telegramDialogs = new Map();
    return dialogs.filter(dialog => dialog.entity).map(dialog => {
      const id = String(dialog.id);
      telegramDialogs.set(id, dialog.entity);
      return { id, title: String(dialog.title || "Telegram chat") };
    });
  });

  ipcMain.handle("telegram:select-chat", async (event, chatKey) => {
    assertMainWindow(event);
    if (!telegramClient) throw new Error("Connect Telegram first.");
    if (driveProcess && driveProcess.exitCode === null) throw new Error("Unmount the Windows drive before switching Telegram storage chats.");
    if (transferInProgress) throw new Error("Wait for the current Telegram transfer to finish before switching chats.");
    const entity = telegramDialogs.get(String(chatKey));
    if (!entity) throw new Error("That Telegram chat is no longer available. Refresh the chat list.");
    if (localBridge) {
      await localBridge.close();
      localBridge = null;
    }
    const [{ TelegramProvider }, { RangeCache }] = await Promise.all([
      import("../src/providers/telegram-provider.js"),
      import("../src/core/range-cache.js")
    ]);
    selectedChatKey = String(chatKey);
    activeChatEntity = entity;
    activeTelegramProvider = new TelegramProvider(telegramClient, {
      chat: entity,
      chatKey: selectedChatKey,
      maxMessages: 5000,
      requestSize: 512 * 1024
    });
    activeRangeCache = new RangeCache(activeTelegramProvider, {
      maxBytes: 0,
      chunkBytes: 512 * 1024
    });
    const entries = await activeTelegramProvider.list();
    const { createLocalBridge } = await import("../src/core/local-bridge.js");
    localBridge = await createLocalBridge({
      provider: activeTelegramProvider,
      cache: activeRangeCache,
      maxRangeBytes: 8 * 1024 * 1024
    });
    scheduleAutoSync();
    return entries;
  });


  ipcMain.handle("telegram:upload-files", async event => {
    assertMainWindow(event);
    if (!telegramClient || !activeChatEntity || !activeTelegramProvider) throw new Error("Connect Telegram and select a storage chat first.");
    if (transferInProgress) throw new Error("A Telegram transfer is already in progress.");
    beginTransfer();
    try {
      const selection = await dialog.showOpenDialog(mainWindow, {
        title: "Choose files to upload to Telegram",
        properties: ["openFile", "multiSelections"]
      });
      if (selection.canceled || !selection.filePaths.length) return { cancelled: true, entries: [] };
      const totalFiles = selection.filePaths.length;
      for (let index = 0; index < totalFiles; index++) {
        const filePath = selection.filePaths[index];
        const fileName = path.basename(filePath);
        await telegramClient.sendFile(activeChatEntity, {
          file: filePath,
          forceDocument: true,
          supportsStreaming: /\.mp4$/i.test(fileName),
          workers: 2,
          progressCallback: progress => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send("ovdt:telegram-upload-progress", {
                fileName,
                fileIndex: index + 1,
                totalFiles,
                progress: Number(progress)
              });
            }
          }
        });
      }
      const entries = await activeTelegramProvider.list();
      for (const filePath of selection.filePaths) {
        const stat = await fs.promises.stat(filePath).catch(() => null);
        recordTransfer({ kind: "upload", name: path.basename(filePath), size: stat?.size ?? 0, status: "success" });
      }
      return { cancelled: false, entries };
    } catch (error) {
      recordTransfer({ kind: "upload", name: "Upload batch", size: 0, status: "failed" });
      throw error;
    } finally {
      endTransfer();
    }
  });

  ipcMain.handle("telegram:read-range", async (event, request) => {
    assertMainWindow(event);
    if (!activeRangeCache) throw new Error("Select a Telegram storage chat first.");
    const id = String(request?.id ?? "");
    const offset = Number(request?.offset);
    const length = Number(request?.length);
    if (!Number.isSafeInteger(length) || length <= 0 || length > 8 * 1024 * 1024) {
      throw new Error("Range requests must be between 1 byte and 8 MiB.");
    }
    const bytes = await activeRangeCache.read(id, offset, length);
    return bytes;
  });


  ipcMain.handle("drive:mount", async (event, requestedLetter) => {
    assertMainWindow(event);
    if (process.platform !== "win32") throw new Error("Windows drive mounting is available only on Windows 11.");
    if (!localBridge) throw new Error("Connect Telegram and select a storage chat first.");
    if (driveProcess && driveProcess.exitCode === null) throw new Error("OVDT-DRIVE is already mounting or mounted.");
    const settings = readAppSettings();
    const letter = String(requestedLetter || settings.driveLetter).replace(/[:\\]/g, "").toUpperCase();
    if (!/^[D-Z]$/.test(letter)) throw new Error("Choose an unused drive letter from D: to Z: (C: is reserved for Windows).");
    const mountPoint = letter + ":\\";
    if (fs.existsSync(mountPoint)) throw new Error("Drive letter " + letter + ": is already in use. Choose another letter in Settings.");
    const executable = app.isPackaged
      ? path.join(process.resourcesPath, "drivefs", "OVDT.DriveFs.exe")
      : path.join(__dirname, "..", "windows", "OVDT.DriveFs", "publish", "OVDT.DriveFs.exe");
    if (!fs.existsSync(executable)) {
      throw new Error("The Dokan drive engine has not been built yet. Run the Windows build workflow first.");
    }

    const child = spawn(executable, [], { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
    driveProcess = child;
    mountedDrivePoint = mountPoint;
    let stdoutBuffer = "";
    child.stdout.on("data", chunk => {
      stdoutBuffer += chunk.toString();
      const lines = stdoutBuffer.split(/\r?\n/);
      stdoutBuffer = lines.pop() || "";
      for (const line of lines) {
        if (line.startsWith("MOUNTED:")) {
          mountedDrivePoint = line.slice("MOUNTED:".length);
          if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("ovdt:drive-status", { mounted: true, mountPoint: mountedDrivePoint });
        }
        if (line.startsWith("UNMOUNTED:")) {
          if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("ovdt:drive-status", { mounted: false, mountPoint });
        }
      }
    });
    child.on("error", error => {
      driveProcess = null;
      mountedDrivePoint = null;
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("ovdt:drive-error", { message: error.message });
    });
    child.stdin.on("error", error => {
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("ovdt:drive-error", { message: error.message });
    });
    child.stderr.on("data", chunk => {
      const message = chunk.toString().trim();
      if (message && mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("ovdt:drive-error", { message });
      }
    });
    child.on("exit", (code, signal) => {
      if (driveProcess === child) driveProcess = null;
      mountedDrivePoint = null;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("ovdt:drive-status", { mounted: false, mountPoint, exitCode: code, signal });
      }
    });
    try {
      child.stdin.write(JSON.stringify({ url: localBridge.url, token: localBridge.token, mountPoint, volumeLabel: settings.driveName }) + "\n");
    } catch (error) {
      child.kill();
      throw new Error("Could not start the Dokan drive engine: " + error.message);
    }
    return { starting: true, mountPoint };
  });

  ipcMain.handle("drive:unmount", event => {
    assertMainWindow(event);
    if (!driveProcess || driveProcess.exitCode !== null) return { mounted: false };
    try { driveProcess.stdin.write("UNMOUNT\n"); }
    catch (error) { throw new Error("Could not send the unmount request: " + error.message); }
    return { stopping: true, mountPoint: mountedDrivePoint };
  });

  ipcMain.handle("drive:status", event => {
    assertMainWindow(event);
    return { mounted: Boolean(driveProcess && driveProcess.exitCode === null), mountPoint: mountedDrivePoint };
  });

  ipcMain.on("telegram:auth-response", (event, payload) => {
    if (!mainWindow || event.sender !== mainWindow.webContents) return;
    if (!payload || typeof payload.requestId !== "string") return;
    const pending = pendingAuthPrompts.get(payload.requestId);
    if (!pending) return;
    pendingAuthPrompts.delete(payload.requestId);
    if (payload.cancelled === true) pending.reject(new Error("Authentication cancelled"));
    else if (typeof payload.value === "string" && payload.value.length > 0 && payload.value.length <= 1024) pending.resolve(payload.value);
    else pending.reject(new Error("A valid verification response is required"));
  });

  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

let shutdownInProgress = false;
app.on("before-quit", event => {
  if (shutdownInProgress) return;
  event.preventDefault();
  shutdownInProgress = true;
  loginCancelled = true;
  if (qrLoginAbortController) qrLoginAbortController.abort();
  rejectPendingAuthPrompts(new Error("App is closing"));

  void (async () => {
    const child = driveProcess;
    if (child && child.exitCode === null) {
      await new Promise(resolve => {
        child.once("exit", resolve);
        try { child.stdin.write("UNMOUNT\n"); } catch {}
        setTimeout(() => {
          if (driveProcess === child && child.exitCode === null) child.kill();
        }, 5000).unref();
      });
    }
    if (transferInProgress) await transferFinishedPromise;
    const tasks = [];
    if (localBridge) tasks.push(localBridge.close());
    if (telegramClient) tasks.push(telegramClient.disconnect());
    await Promise.allSettled(tasks);
    app.exit(0);
  })();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
