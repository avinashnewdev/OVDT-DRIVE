import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";

test("external dashboard JavaScript parses successfully", async () => {
  const renderer = await readFile(new URL("../desktop/renderer.js", import.meta.url), "utf8");
  assert.ok(renderer.length > 0, "dashboard renderer must not be empty");
  assert.doesNotThrow(() => new Script(renderer, { filename: "desktop/renderer.js" }));
});

test("dashboard includes Telegram login and storage chat controls", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  for (const id of ["telegramModal", "telegramQrMode", "telegramQrPanel", "telegramQrImage", "telegramChatModal", "telegramChatSelect"]) {
    assert.ok(html.includes('id="' + id + '"'), "missing element: " + id);
  }
  for (const id of ["telegramApiId", "telegramApiHash", "telegramPhone"]) {
    assert.ok(!html.includes('id="' + id + '"'), "end users must not be asked for " + id);
  }
});
