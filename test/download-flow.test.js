import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [main, preload, html, renderer] = await Promise.all([
  readFile(new URL("../desktop/main.cjs", import.meta.url), "utf8"),
  readFile(new URL("../desktop/preload.cjs", import.meta.url), "utf8"),
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../desktop/renderer.js", import.meta.url), "utf8")
]);

test("manual Telegram download streams to a user-selected path and cleans partial files", () => {
  const handlerStart = main.indexOf('ipcMain.handle("telegram:download-file"');
  const transferLock = main.indexOf("beginTransfer()", handlerStart);
  const saveDialog = main.indexOf("dialog.showSaveDialog", handlerStart);
  assert.ok(handlerStart >= 0 && transferLock > handlerStart && saveDialog > transferLock,
    "chat switching must be blocked before the save dialog opens");
  assert.match(main, /telegramClient\.iterDownload/);
  assert.match(main, /\.ovdt-partial/);
  assert.match(main, /fs\.promises\.rm\(tempPath/);
  assert.match(main, /ovdt:telegram-download-progress/);
  assert.match(main, /if \(transferInProgress\) await transferFinishedPromise/);
});

test("dashboard uses narrow preload methods for download and progress", () => {
  assert.match(preload, /downloadTelegramFile:\s*fileId\s*=>\s*ipcRenderer\.invoke\("telegram:download-file",\s*fileId\)/);
  assert.match(preload, /onDownloadProgress:/);
  assert.match(renderer, /data-download-id=/);
  assert.match(renderer, /onDownloadProgress/);
});
