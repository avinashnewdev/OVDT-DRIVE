import test from "node:test";
import assert from "node:assert/strict";
import { RangeCache } from "../src/core/range-cache.js";
import { MockProvider } from "../src/providers/mock-provider.js";

test("reads exact requested ranges across chunk boundaries", async () => {
  const provider = new MockProvider({ sample: "abcdefghijklmnopqrstuvwxyz" });
  const cache = new RangeCache(provider, { chunkBytes: 8, maxBytes: 64 });
  const bytes = await cache.read("sample", 5, 14);
  assert.equal(new TextDecoder().decode(bytes), "fghijklmnopqrs");
});

test("reuses cached chunks for overlapping reads", async () => {
  const provider = new MockProvider({ sample: "0123456789abcdef" });
  const cache = new RangeCache(provider, { chunkBytes: 4, maxBytes: 32 });
  await cache.read("sample", 0, 8);
  const firstCount = provider.calls.length;
  await cache.read("sample", 2, 4);
  assert.equal(provider.calls.length, firstCount);
  assert.equal(cache.stats.bytes, 8);
});

test("evicts least-recently-used chunks to respect byte budget", async () => {
  const provider = new MockProvider({ sample: "abcdefghijklmnop" });
  const cache = new RangeCache(provider, { chunkBytes: 4, maxBytes: 8 });
  await cache.read("sample", 0, 4);
  await cache.read("sample", 4, 4);
  await cache.read("sample", 8, 4);
  assert.equal(cache.stats.bytes, 8);
  assert.equal(cache.stats.entries, 2);
});

test("returns a short read at end of file", async () => {
  const cache = new RangeCache(new MockProvider({ sample: "hello" }), { chunkBytes: 4, maxBytes: 16 });
  const bytes = await cache.read("sample", 2, 20);
  assert.equal(new TextDecoder().decode(bytes), "llo");
});

test("rejects invalid ranges", async () => {
  const cache = new RangeCache(new MockProvider({ sample: "abc" }));
  await assert.rejects(cache.read("sample", -1, 2), RangeError);
  await assert.rejects(cache.read("sample", 0, 0), RangeError);
});

test("fails clearly for missing remote objects", async () => {
  const cache = new RangeCache(new MockProvider());
  await assert.rejects(cache.read("missing", 0, 4), /not found/i);
});

test("clear releases cached memory accounting", async () => {
  const cache = new RangeCache(new MockProvider({ sample: "abcdefgh" }), { chunkBytes: 4 });
  await cache.read("sample", 0, 8);
  cache.clear();
  assert.equal(cache.stats.bytes, 0);
  assert.equal(cache.stats.entries, 0);
});


test("rejects reads larger than the configured per-request memory bound", async () => {
  const cache = new RangeCache(new MockProvider({ sample: "abcdefgh" }), { chunkBytes: 4, maxReadBytes: 4 });
  await assert.rejects(cache.read("sample", 0, 5), /maximum read size/i);
});
