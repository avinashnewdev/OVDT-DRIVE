const { contextBridge, ipcRenderer } = require("electron");

const authPromptListeners = new Set();
ipcRenderer.on("ovdt:telegram-auth-prompt", (_event, payload) => {
  for (const listener of authPromptListeners) listener(payload);
});
const uploadProgressListeners = new Set();
ipcRenderer.on("ovdt:telegram-upload-progress", (_event, payload) => {
  for (const listener of uploadProgressListeners) listener(payload);
});

// Expose only explicit, narrow operations. Never expose Node, raw IPC,
// filesystem paths, API hashes, or Telegram session strings.
contextBridge.exposeInMainWorld("ovdtDrive", Object.freeze({
  getAppInfo: () => ipcRenderer.invoke("ovdt:app-info"),
  getTelegramStatus: () => ipcRenderer.invoke("telegram:status"),
  resumeTelegram: () => ipcRenderer.invoke("telegram:resume"),
  listTelegramDialogs: () => ipcRenderer.invoke("telegram:list-dialogs"),
  selectTelegramChat: chatId => ipcRenderer.invoke("telegram:select-chat", chatId),
  readFileRange: request => ipcRenderer.invoke("telegram:read-range", request),
  uploadFiles: () => ipcRenderer.invoke("telegram:upload-files"),
  onUploadProgress: callback => {
    if (typeof callback !== "function") return () => {};
    uploadProgressListeners.add(callback);
    return () => uploadProgressListeners.delete(callback);
  },
  connectTelegram: credentials => ipcRenderer.invoke("telegram:connect", credentials),
  respondToAuthPrompt: response => ipcRenderer.send("telegram:auth-response", response),
  onAuthPrompt: callback => {
    if (typeof callback !== "function") return () => {};
    authPromptListeners.add(callback);
    return () => authPromptListeners.delete(callback);
  }
}));
