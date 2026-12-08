import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const main = await readFile(new URL("../desktop/main.cjs", import.meta.url), "utf8");

test("MP4 uploads use teleproto's supported streaming option", () => {
  assert.match(main, /supportsStreaming:\s*\/\\\.mp4\$\/i\.test\(fileName\)/);
  assert.doesNotMatch(main, /supportsStreaming:/);
});
