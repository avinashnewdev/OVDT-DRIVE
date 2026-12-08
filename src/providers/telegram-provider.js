import { StorageProvider, validateRange } from "../core/provider.js";

const DEFAULT_REQUEST_SIZE = 256 * 1024;

function toSafeNumber(value, fieldName) {
  const number = typeof value === "bigint" ? Number(value) : Number(value);
  if (!Number.isSafeInteger(number) || number < 0) throw new Error("Invalid Telegram " + fieldName);
  return number;
}

function getFileName(document, fallback) {
  const attributes = Array.isArray(document.attributes) ? document.attributes : [];
  const fileAttribute = attributes.find(item =>
    item?.className === "DocumentAttributeFilename" ||
    item?.constructor?.name === "DocumentAttributeFilename" ||
    typeof item?.fileName === "string"
  );
  return fileAttribute?.fileName || fallback;
}

function getDocument(message) {
  const media = message?.media;
  const document = media?.document;
  if (!document || document.className === "DocumentEmpty") return null;
  return document;
}

/**
 * Telegram provider for one explicitly selected chat/channel.
 * Telegram messages are the objects; this adapter does not pretend that
 * Telegram supplies a normal folder tree. Each configured chat is a root.
 *
 * The client must already be authenticated with teleproto. The adapter never
 * asks for or stores API credentials/session strings.
 */
export class TelegramProvider extends StorageProvider {
  #client;
  #chat;
  #chatKey;
  #maxMessages;
  #requestSize;
  #messageCache = new Map();

  constructor(client, { chat, chatKey = String(chat), maxMessages = 5000, requestSize = DEFAULT_REQUEST_SIZE } = {}) {
    super();
    if (!client || typeof client.iterMessages !== "function" || typeof client.getMessages !== "function" || typeof client.iterDownload !== "function") {
      throw new TypeError("An authenticated teleproto-compatible client is required");
    }
    if (chat === undefined || chat === null || String(chat).length === 0) throw new TypeError("A Telegram source chat is required");
    if (!Number.isSafeInteger(maxMessages) || maxMessages <= 0) throw new RangeError("maxMessages must be a positive safe integer");
    if (!Number.isSafeInteger(requestSize) || requestSize < 4096 || requestSize > 1024 * 1024 || requestSize % 4096 !== 0) {
      throw new RangeError("requestSize must be a multiple of 4096 between 4 KiB and 1 MiB");
    }
    this.#client = client;
    this.#chat = chat;
    this.#chatKey = String(chatKey);
    this.#maxMessages = maxMessages;
    this.#requestSize = requestSize;
  }

  #makeId(messageId) {
    return "tgmsg:" + encodeURIComponent(this.#chatKey) + ":" + String(messageId);
  }

  #parseId(id) {
    if (typeof id !== "string" || !id.startsWith("tgmsg:")) throw new Error("Invalid Telegram file identifier");
    const split = id.lastIndexOf(":");
    const key = decodeURIComponent(id.slice(6, split));
    const messageId = Number(id.slice(split + 1));
    if (key !== this.#chatKey || !Number.isSafeInteger(messageId) || messageId <= 0) {
      throw new Error("Telegram file does not belong to this configured source chat");
    }
    return messageId;
  }

  #toEntry(message) {
    const document = getDocument(message);
    if (!document) return null;
    const id = this.#makeId(message.id);
    const size = toSafeNumber(document.size, "document size");
    return {
      id,
      name: getFileName(document, "telegram-" + message.id),
      kind: "file",
      size,
      mimeType: document.mimeType || "application/octet-stream",
      canDelete: message.out === true,
      modifiedAt: message.date ? new Date(Number(message.date) * 1000).toISOString() : null
    };
  }

  async list(_parentId = null, { signal } = {}) {
    const entries = [];
    this.#messageCache.clear();
    for await (const message of this.#client.iterMessages(this.#chat, { limit: this.#maxMessages })) {
      if (signal?.aborted) throw signal.reason ?? new Error("Listing aborted");
      const entry = this.#toEntry(message);
      if (entry) {
        entries.push(entry);
        this.#messageCache.set(entry.id, message);
      }
    }
    return entries;
  }

  async stat(id) {
    const messageId = this.#parseId(id);
    let message = this.#messageCache.get(id);
    if (!message) {
      const result = await this.#client.getMessages(this.#chat, { ids: messageId });
      message = result?.[0];
      if (message) this.#messageCache.set(id, message);
    }
    const entry = message && this.#toEntry(message);
    if (!entry) throw new Error("Telegram file message not found");
    return entry;
  }

  async readRange(id, offset, length, { signal } = {}) {
    validateRange(offset, length);
    const messageId = this.#parseId(id);
    let message = this.#messageCache.get(id);
    if (!message) {
      const result = await this.#client.getMessages(this.#chat, { ids: messageId });
      message = result?.[0];
      if (message) this.#messageCache.set(id, message);
    }
    const entry = message && this.#toEntry(message);
    if (!entry) throw new Error("Telegram file message not found");
    if (offset >= entry.size) {
      return { data: new Uint8Array(0), start: offset, end: offset, totalSize: entry.size };
    }
    const wanted = Math.min(length, entry.size - offset);
    const output = new Uint8Array(wanted);
    let written = 0;
    for await (const part of this.#client.iterDownload(message, {
      offset,
      limit: wanted,
      requestSize: this.#requestSize,
      signal
    })) {
      if (signal?.aborted) throw signal.reason ?? new Error("Read aborted");
      const bytes = part instanceof Uint8Array ? part : new Uint8Array(part);
      const count = Math.min(bytes.byteLength, wanted - written);
      output.set(bytes.subarray(0, count), written);
      written += count;
      if (written >= wanted) break;
    }
    return {
      data: output.slice(0, written),
      start: offset,
      end: written ? offset + written - 1 : offset,
      totalSize: entry.size
    };
  }
}
