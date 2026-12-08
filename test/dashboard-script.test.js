import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";

test("dashboard inline JavaScript parses successfully", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const match = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(match, "dashboard must contain its application script");
  assert.doesNotThrow(() => new Script(match[1], { filename: "index.html:inline-script" }));
});

test("dashboard includes Telegram login and storage chat controls", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  for (const id of ["telegramModal", "telegramApiId", "telegramApiHash", "telegramPhone", "telegramChatModal", "telegramChatSelect"]) {
    assert.ok(html.includes('id="' + id + '"'), "missing element: " + id);
  }
});
