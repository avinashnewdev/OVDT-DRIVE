const { app, BrowserWindow, ipcMain, safeStorage } = require("electron");
const path = require("node:path");

let mainWindow;
let sessionStore;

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
      webSecurity: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, "..", "index.html"));
  mainWindow.on("closed", () => { mainWindow = null; });
}

app.whenReady().then(async () => {
  const { EncryptedSessionStore } = await import("../src/security/encrypted-session-store.js");
  sessionStore = new EncryptedSessionStore({
    filePath: path.join(app.getPath("userData"), "telegram-session.bin"),
    safeStorage
  });

  ipcMain.handle("ovdt:app-info", () => ({
    name: app.getName(),
    version: app.getVersion(),
    platform: process.platform
  }));

  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
