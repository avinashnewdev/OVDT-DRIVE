import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const renderer = await readFile(new URL("../desktop/renderer.js", import.meta.url), "utf8");

test("dashboard uses an external renderer script and blocks inline scripts", () => {
  assert.match(html, /script-src 'self'/);
  assert.doesNotMatch(html, /script-src\\s+[^;]*'unsafe-inline'/);
  assert.match(html, /<script src="\.\/desktop\/renderer\.js" defer><\/script>/);
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/);
});

test("dashboard escapes remote file metadata before rendering HTML rows", () => {
  assert.ok(renderer.includes("esc(f.name)"), "remote filenames must be escaped");
  assert.ok(renderer.includes("esc(String(f.type??''))"), "remote MIME types must be escaped");
  assert.ok(renderer.includes("esc(String(f.size??''))"), "file sizes must be escaped");
  assert.ok(renderer.includes("esc(String(f.modified??''))"), "modified labels must be escaped");
  assert.ok(renderer.includes("data-delete-id="), "file action attributes must be present");
  assert.ok(renderer.includes("esc(f.id)"), "file IDs in action attributes must be escaped");
});
