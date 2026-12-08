import { validateRange } from "./provider.js";

/**
 * Bounded LRU cache for remote byte ranges. Identical in-flight chunk reads
 * are coalesced. This first version is memory-only, not a disk cache.
 */
export class RangeCache {
  #provider; #maxBytes; #chunkBytes; #maxReadBytes; #entries = new Map(); #inflight = new Map(); #bytes = 0;

  constructor(provider, { maxBytes = 64 * 1024 * 1024, chunkBytes = 256 * 1024, maxReadBytes = 8 * 1024 * 1024 } = {}) {
    if (!provider || typeof provider.readRange !== "function") throw new TypeError("A provider with readRange() is required");
    if (!Number.isSafeInteger(maxBytes) || maxBytes < 0) throw new RangeError("maxBytes must be a non-negative safe integer");
    if (!Number.isSafeInteger(chunkBytes) || chunkBytes <= 0) throw new RangeError("chunkBytes must be a positive safe integer");
    if (!Number.isSafeInteger(maxReadBytes) || maxReadBytes <= 0) throw new RangeError("maxReadBytes must be a positive safe integer");
    this.#provider = provider; this.#maxBytes = maxBytes; this.#chunkBytes = chunkBytes; this.#maxReadBytes = maxReadBytes;
  }

  get stats() {
    return Object.freeze({ bytes: this.#bytes, entries: this.#entries.size, inFlight: this.#inflight.size, maxBytes: this.#maxBytes });
  }

  clear() { this.#entries.clear(); this.#bytes = 0; }

  async read(id, offset, length, options = {}) {
    if (typeof id !== "string" || id.length === 0) throw new TypeError("id is required");
    validateRange(offset, length);
    if (length > this.#maxReadBytes) throw new RangeError("requested read exceeds the configured maximum read size");
    if (options.signal?.aborted) throw options.signal.reason ?? new Error("Read aborted");
    const output = new Uint8Array(length);
    let written = 0;
    while (written < length) {
      if (options.signal?.aborted) throw options.signal.reason ?? new Error("Read aborted");
      const absolute = offset + written;
      const chunkStart = Math.floor(absolute / this.#chunkBytes) * this.#chunkBytes;
      const within = absolute - chunkStart;
      const chunk = await this.#getChunk(id, chunkStart, options);
      if (within >= chunk.byteLength) break;
      const count = Math.min(chunk.byteLength - within, length - written);
      output.set(chunk.subarray(within, within + count), written);
      written += count;
      if (count === 0 || chunk.byteLength < this.#chunkBytes) break;
    }
    return output.slice(0, written);
  }

  async #getChunk(id, start, options) {
    const key = id + ":" + start;
    const cached = this.#entries.get(key);
    if (cached) {
      this.#entries.delete(key); this.#entries.set(key, cached); return cached;
    }
    const pending = this.#inflight.get(key);
    if (pending) return pending;

    const request = (async () => {
      const result = await this.#provider.readRange(id, start, this.#chunkBytes, options);
      const data = result?.data;
      if (!(data instanceof Uint8Array)) throw new TypeError("Provider readRange() must return Uint8Array data");
      if (data.byteLength > this.#chunkBytes) throw new Error("Provider returned more bytes than requested");
      if (data.byteLength <= this.#maxBytes && data.byteLength > 0) {
        while (this.#bytes + data.byteLength > this.#maxBytes) {
          const oldestKey = this.#entries.keys().next().value;
          if (oldestKey === undefined) break;
          const oldest = this.#entries.get(oldestKey);
          this.#entries.delete(oldestKey); this.#bytes -= oldest.byteLength;
        }
        this.#entries.set(key, data.slice()); this.#bytes += data.byteLength;
      }
      return data;
    })();
    this.#inflight.set(key, request);
    try { return await request; } finally { this.#inflight.delete(key); }
  }
}
