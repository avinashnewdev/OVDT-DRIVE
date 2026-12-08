const { contextBridge, ipcRenderer } = require("electron");

// Deliberately expose a tiny read-only API. Telegram credentials, session
// strings, filesystem access, and Node APIs never enter the renderer.
contextBridge.exposeInMainWorld("ovdtDrive", Object.freeze({
  getAppInfo: () => ipcRenderer.invoke("ovdt:app-info")
}));
