import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [main, preload, html] = await Promise.all([
  readFile(new URL("../desktop/main.cjs", import.meta.url), "utf8"),
  readFile(new URL("../desktop/preload.cjs", import.meta.url), "utf8"),
  readFile(new URL("../index.html", import.meta.url), "utf8")
]);

test("manual Telegram download streams to a user-selected path and cleans partial files", () => {
  assert.match(main, /telegram:download-file/);
  assert.match(main, /dialog\.showSaveDialog/);
  assert.match(main, /telegramClient\.iterDownload/);
  assert.match(main, /\.ovdt-partial/);
  assert.match(main, /fs\.promises\.rm\(tempPath/);
  assert.match(main, /ovdt:telegram-download-progress/);
});

test("dashboard uses narrow preload methods for download and progress", () => {
  assert.match(preload, /downloadTelegramFile:\s*fileId\s*=>\s*ipcRenderer\.invoke\("telegram:download-file",\s*fileId\)/);
  assert.match(preload, /onDownloadProgress:/);
  assert.match(html, /data-download-id=/);
  assert.match(html, /onDownloadProgress/);
});
