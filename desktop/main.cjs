const { app, BrowserWindow, ipcMain, safeStorage, dialog } = require("electron");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

let mainWindow;
let sessionStore;
let telegramClient = null;
let telegramDialogs = new Map();
let activeTelegramProvider = null;
let activeRangeCache = null;
let selectedChatKey = null;
let activeChatEntity = null;
let localBridge = null;
const pendingAuthPrompts = new Map();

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
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith("file://")) event.preventDefault();
  });
  mainWindow.loadFile(path.join(__dirname, "..", "index.html"));
  mainWindow.on("closed", () => { mainWindow = null; });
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

  ipcMain.handle("ovdt:app-info", event => {
    assertMainWindow(event);
    return { name: app.getName(), version: app.getVersion(), platform: process.platform };
  });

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
    const apiId = Number(credentials?.apiId);
    const apiHash = String(credentials?.apiHash ?? "").trim();
    const phoneNumber = String(credentials?.phoneNumber ?? "").trim();
    if (!Number.isSafeInteger(apiId) || apiId <= 0) throw new Error("Enter a valid Telegram API ID.");
    if (!/^[a-fA-F0-9]{32}$/.test(apiHash)) throw new Error("Enter the 32-character API Hash from my.telegram.org.");
    if (!/^\+[1-9]\d{7,14}$/.test(phoneNumber)) throw new Error("Enter your phone number in international format, for example +919876543210.");

    const client = await createTelegramClient({ apiId, apiHash, session: "" });
    try {
      await client.start({
        phoneNumber: async () => phoneNumber,
        phoneCode: async () => requestAuthInput("code"),
        password: async () => requestAuthInput("password"),
        emailAddress: async () => requestAuthInput("email"),
        emailVerification: async () => requestAuthInput("email-code"),
        onError: () => {}
      });
      const session = client.session.save();
      if (!session) throw new Error("Telegram did not return a session. Please try again.");
      await sessionStore.save(JSON.stringify({ apiId, apiHash, session }));
      telegramClient = client;
      return { connected: true };
    } catch (error) {
      await client.disconnect().catch(() => {});
      throw new Error(error?.errorMessage || error?.message || "Telegram sign-in failed.");
    }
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
    const entity = telegramDialogs.get(String(chatKey));
    if (!entity) throw new Error("That Telegram chat is no longer available. Refresh the chat list.");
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
      requestSize: 256 * 1024
    });
    activeRangeCache = new RangeCache(activeTelegramProvider, {
      maxBytes: 64 * 1024 * 1024,
      chunkBytes: 256 * 1024
    });
    const entries = await activeTelegramProvider.list();
    if (localBridge) {
      await localBridge.close();
      localBridge = null;
    }
    const { createLocalBridge } = await import("../src/core/local-bridge.js");
    localBridge = await createLocalBridge({
      provider: activeTelegramProvider,
      cache: activeRangeCache,
      maxRangeBytes: 8 * 1024 * 1024
    });
    return entries;
  });


  ipcMain.handle("telegram:upload-files", async event => {
    assertMainWindow(event);
    if (!telegramClient || !activeChatEntity) throw new Error("Connect Telegram and select a storage chat first.");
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
        workers: 2,
        progressCallback: (transferred, total) => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send("ovdt:telegram-upload-progress", {
              fileName,
              fileIndex: index + 1,
              totalFiles,
              transferred: String(transferred),
              total: String(total)
            });
          }
        }
      });
    }
    const entries = await activeTelegramProvider.list();
    return { cancelled: false, entries };
  });

  ipcMain.handle("telegram:read-range", async (event, request) => {
    assertMainWindow(event);
    if (!activeRangeCache) throw new Error("Select a Telegram storage chat first.");
    const id = String(request?.id ?? "");
    const offset = Number(request?.offset);
    const length = Number(request?.length);
    const bytes = await activeRangeCache.read(id, offset, length);
    return bytes;
  });

  ipcMain.on("telegram:auth-response", (event, payload) => {
    if (!mainWindow || event.sender !== mainWindow.webContents) return;
    const pending = pendingAuthPrompts.get(payload?.requestId);
    if (!pending) return;
    pendingAuthPrompts.delete(payload.requestId);
    if (payload.cancelled) pending.reject(new Error("Authentication cancelled"));
    else if (typeof payload.value === "string" && payload.value.length > 0) pending.resolve(payload.value);
    else pending.reject(new Error("A response is required to continue sign-in"));
  });

  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("before-quit", () => {
  for (const pending of pendingAuthPrompts.values()) pending.reject(new Error("App is closing"));
  pendingAuthPrompts.clear();
  if (localBridge) void localBridge.close();
  if (telegramClient) void telegramClient.disconnect();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
