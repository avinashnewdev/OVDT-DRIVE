const { contextBridge, ipcRenderer } = require("electron");

const authPromptListeners = new Set();
const qrListeners = new Set();
ipcRenderer.on("ovdt:telegram-auth-prompt", (_event, payload) => {
  for (const listener of authPromptListeners) listener(payload);
});
ipcRenderer.on("ovdt:telegram-qr", (_event, payload) => {
  for (const listener of qrListeners) listener(payload);
});
const uploadProgressListeners = new Set();
const downloadProgressListeners = new Set();
const driveStatusListeners = new Set();
const driveErrorListeners = new Set();
const syncStatusListeners = new Set();
const transferHistoryListeners = new Set();
ipcRenderer.on("ovdt:transfer-history", (_event, payload) => { for (const listener of transferHistoryListeners) listener(payload); });
ipcRenderer.on("ovdt:sync-status", (_event, payload) => { for (const listener of syncStatusListeners) listener(payload); });
ipcRenderer.on("ovdt:telegram-upload-progress", (_event, payload) => {
  for (const listener of uploadProgressListeners) listener(payload);
});
ipcRenderer.on("ovdt:telegram-download-progress", (_event, payload) => {
  for (const listener of downloadProgressListeners) listener(payload);
});
ipcRenderer.on("ovdt:drive-status", (_event, payload) => {
  for (const listener of driveStatusListeners) listener(payload);
});
ipcRenderer.on("ovdt:drive-error", (_event, payload) => {
  for (const listener of driveErrorListeners) listener(payload);
});

// Expose only explicit, narrow operations. Never expose Node, raw IPC,
// filesystem paths, API hashes, or Telegram session strings.
contextBridge.exposeInMainWorld("ovdtDrive", Object.freeze({
  getAppInfo: () => ipcRenderer.invoke("ovdt:app-info"),
  getAppSettings: () => ipcRenderer.invoke("app-settings:get"),
  saveAppSettings: settings => ipcRenderer.invoke("app-settings:save", settings),
  refreshTelegramFiles: () => ipcRenderer.invoke("telegram:refresh-files"),
  getTransferHistory: () => ipcRenderer.invoke("transfers:history"),
  pinTelegramFileOffline: fileId => ipcRenderer.invoke("telegram:pin-file", fileId),
  getOfflinePins: () => ipcRenderer.invoke("offline-pins:list"),
  removeOfflinePin: fileName => ipcRenderer.invoke("offline-pins:remove", fileName),
  onTransferHistory: callback => { if (typeof callback !== "function") return () => {}; transferHistoryListeners.add(callback); return () => transferHistoryListeners.delete(callback); },
  onSyncStatus: callback => { if (typeof callback !== "function") return () => {}; syncStatusListeners.add(callback); return () => syncStatusListeners.delete(callback); },
  getTelegramStatus: () => ipcRenderer.invoke("telegram:status"),
  resumeTelegram: () => ipcRenderer.invoke("telegram:resume"),
  disconnectTelegram: () => ipcRenderer.invoke("telegram:disconnect"),
  deleteTelegramFile: fileId => ipcRenderer.invoke("telegram:delete-file", fileId),
  downloadTelegramFile: fileId => ipcRenderer.invoke("telegram:download-file", fileId),
  listTelegramDialogs: () => ipcRenderer.invoke("telegram:list-dialogs"),
  selectTelegramChat: chatId => ipcRenderer.invoke("telegram:select-chat", chatId),
  readFileRange: request => ipcRenderer.invoke("telegram:read-range", request),
  uploadFiles: () => ipcRenderer.invoke("telegram:upload-files"),
  mountDrive: driveLetter => ipcRenderer.invoke("drive:mount", driveLetter),
  unmountDrive: () => ipcRenderer.invoke("drive:unmount"),
  getDriveStatus: () => ipcRenderer.invoke("drive:status"),
  onDriveStatus: callback => {
    if (typeof callback !== "function") return () => {};
    driveStatusListeners.add(callback);
    return () => driveStatusListeners.delete(callback);
  },
  onDriveError: callback => {
    if (typeof callback !== "function") return () => {};
    driveErrorListeners.add(callback);
    return () => driveErrorListeners.delete(callback);
  },
  onUploadProgress: callback => {
    if (typeof callback !== "function") return () => {};
    uploadProgressListeners.add(callback);
    return () => uploadProgressListeners.delete(callback);
  },
  onDownloadProgress: callback => {
    if (typeof callback !== "function") return () => {};
    downloadProgressListeners.add(callback);
    return () => downloadProgressListeners.delete(callback);
  },
  connectTelegram: credentials => ipcRenderer.invoke("telegram:connect", credentials),
  cancelTelegramLogin: () => ipcRenderer.invoke("telegram:cancel-login"),
  respondToAuthPrompt: response => ipcRenderer.send("telegram:auth-response", response),
  onAuthPrompt: callback => {
    if (typeof callback !== "function") return () => {};
    authPromptListeners.add(callback);
    return () => authPromptListeners.delete(callback);
  },
  onTelegramQr: callback => {
    if (typeof callback !== "function") return () => {};
    qrListeners.add(callback);
    return () => qrListeners.delete(callback);
  }
}));
