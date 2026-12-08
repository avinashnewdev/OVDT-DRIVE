import test from "node:test";
import assert from "node:assert/strict";
import { TelegramProvider } from "../src/providers/telegram-provider.js";

function makeMessage(id, bytes, name = "clip.mp4") {
  return {
    id,
    date: 1790000000,
    media: { document: {
      className: "Document",
      id: BigInt(id),
      size: BigInt(bytes.length),
      mimeType: "video/mp4",
      attributes: [{ className: "DocumentAttributeFilename", fileName: name }]
    }}
  };
}

function fakeClient(messages) {
  return {
    async *iterMessages(_chat, { limit }) {
      for (const message of messages.slice(0, limit)) yield message;
    },
    async getMessages(_chat, { ids }) {
      return [messages.find(message => message.id === ids)].filter(Boolean);
    },
    async *iterDownload(message, { offset, limit, signal }) {
      if (signal?.aborted) throw signal.reason;
      const bytes = message._bytes;
      yield bytes.slice(offset, Math.min(offset + limit, bytes.length));
    }
  };
}

test("lists only file messages and builds stable source-scoped IDs", async () => {
  const bytes = new TextEncoder().encode("video");
  const message = makeMessage(42, bytes, "movie.mp4");
  message.out = true;
  message._bytes = bytes;
  const provider = new TelegramProvider(fakeClient([message]), { chat: "my-channel", chatKey: "my-channel" });
  const [entry] = await provider.list();
  assert.equal(entry.name, "movie.mp4");
  assert.equal(entry.size, 5);
  assert.equal(entry.id, "tgmsg:my-channel:42");
  assert.equal(entry.canDelete, true);
});

test("reads a requested byte range without requesting the full file", async () => {
  const bytes = new TextEncoder().encode("0123456789");
  const message = makeMessage(7, bytes);
  message._bytes = bytes;
  const provider = new TelegramProvider(fakeClient([message]), { chat: "me" });
  const result = await provider.readRange("tgmsg:me:7", 3, 4);
  assert.equal(new TextDecoder().decode(result.data), "3456");
  assert.equal(result.totalSize, 10);
});

test("returns empty range when offset is beyond EOF", async () => {
  const bytes = new TextEncoder().encode("abc");
  const message = makeMessage(8, bytes);
  message._bytes = bytes;
  const provider = new TelegramProvider(fakeClient([message]), { chat: "me" });
  const result = await provider.readRange("tgmsg:me:8", 10, 4);
  assert.equal(result.data.byteLength, 0);
});

test("rejects identifiers from a different source chat", async () => {
  const provider = new TelegramProvider(fakeClient([]), { chat: "my-chat" });
  await assert.rejects(provider.stat("tgmsg:other-chat:3"), /does not belong/i);
});

test("reuses listed message metadata during subsequent byte-range reads", async () => {
  const bytes = new TextEncoder().encode("cached-data");
  const message = makeMessage(91, bytes, "cached.bin");
  message._bytes = bytes;
  let metadataFetches = 0;
  const client = fakeClient([message]);
  const originalGetMessages = client.getMessages;
  client.getMessages = async (...args) => {
    metadataFetches++;
    return originalGetMessages(...args);
  };
  const provider = new TelegramProvider(client, { chat: "cache-chat" });
  await provider.list();
  const result = await provider.readRange("tgmsg:cache-chat:91", 0, 6);
  assert.equal(new TextDecoder().decode(result.data), "cached");
  assert.equal(metadataFetches, 0);
});
