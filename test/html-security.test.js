import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");

test("dashboard escapes remote file metadata before rendering HTML rows", () => {
  assert.ok(html.includes("esc(f.name)"), "remote filenames must be escaped");
  assert.ok(html.includes("esc(String(f.type??''))"), "remote MIME types must be escaped");
  assert.ok(html.includes("esc(String(f.size??''))"), "file sizes must be escaped");
  assert.ok(html.includes("esc(String(f.modified??''))"), "modified labels must be escaped");
  assert.ok(html.includes("data-delete-id=\"'+esc(f.id)+'\""), "file IDs in action attributes must be escaped");
});
