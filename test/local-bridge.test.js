import test from "node:test";
import assert from "node:assert/strict";
import { RangeCache } from "../src/core/range-cache.js";
import { MockProvider } from "../src/providers/mock-provider.js";
import { createLocalBridge } from "../src/core/local-bridge.js";

test("requires bearer token and serves only requested byte ranges", async () => {
  const provider = new MockProvider({ sample: "0123456789abcdef" });
  const cache = new RangeCache(provider, { chunkBytes: 4, maxBytes: 32 });
  const bridge = await createLocalBridge({ provider, cache, maxRangeBytes: 8 });
  try {
    const denied = await fetch(bridge.url + "/v1/status");
    assert.equal(denied.status, 401);

    const response = await fetch(bridge.url + "/v1/files/sample", {
      headers: { Authorization: "Bearer " + bridge.token, Range: "bytes=3-7" }
    });
    assert.equal(response.status, 206);
    assert.equal(response.headers.get("content-range"), "bytes 3-7/16");
    assert.equal(await response.text(), "34567");
  } finally {
    await bridge.close();
  }
});

test("rejects whole-file requests and ranges above the configured bound", async () => {
  const provider = new MockProvider({ sample: "0123456789abcdef" });
  const cache = new RangeCache(provider, { chunkBytes: 4, maxBytes: 32 });
  const bridge = await createLocalBridge({ provider, cache, maxRangeBytes: 4 });
  try {
    const headers = { Authorization: "Bearer " + bridge.token };
    const whole = await fetch(bridge.url + "/v1/files/sample", { headers });
    assert.equal(whole.status, 416);
    const tooLarge = await fetch(bridge.url + "/v1/files/sample", {
      headers: { ...headers, Range: "bytes=0-8" }
    });
    assert.equal(tooLarge.status, 416);
  } finally {
    await bridge.close();
  }
});

test("lists provider metadata behind authentication", async () => {
  const provider = new MockProvider({ sample: "hello" });
  const cache = new RangeCache(provider);
  const bridge = await createLocalBridge({ provider, cache });
  try {
    const response = await fetch(bridge.url + "/v1/files", {
      headers: { Authorization: "Bearer " + bridge.token }
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.files[0].name, "sample");
  } finally {
    await bridge.close();
  }
});


test("rejects unsupported methods and malformed encoded file IDs", async () => {
  const provider = new MockProvider({ sample: "0123456789" });
  const cache = new RangeCache(provider, { chunkBytes: 4, maxBytes: 32 });
  const bridge = await createLocalBridge({ provider, cache, maxRangeBytes: 8 });
  try {
    const headers = { Authorization: "Bearer " + bridge.token };
    const method = await fetch(bridge.url + "/v1/status", { method: "POST", headers });
    assert.equal(method.status, 405);
    assert.equal(method.headers.get("allow"), "GET, HEAD");

    const malformed = await fetch(bridge.url + "/v1/files/%E0%A4%A", {
      headers: { ...headers, Range: "bytes=0-1" }
    });
    assert.equal(malformed.status, 400);
  } finally {
    await bridge.close();
  }
});
