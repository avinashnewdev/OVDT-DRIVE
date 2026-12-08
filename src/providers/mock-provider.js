import { StorageProvider, validateRange } from "../core/provider.js";

/** In-memory provider for deterministic tests; no network or credentials. */
export class MockProvider extends StorageProvider {
  #objects = new Map(); #calls = [];

  constructor(objects = {}) {
    super();
    for (const [id, value] of Object.entries(objects)) {
      const data = value instanceof Uint8Array ? value : new TextEncoder().encode(String(value));
      this.#objects.set(id, data.slice());
    }
  }

  get calls() { return this.#calls.map(call => ({ ...call })); }

  async list() {
    return [...this.#objects.entries()].map(([id, data]) => ({
      id, name: id, kind: "file", size: data.byteLength,
      mimeType: "application/octet-stream", modifiedAt: null
    }));
  }

  async stat(id) {
    const data = this.#objects.get(id);
    if (!data) throw new Error("Remote object not found");
    return { id, name: id, kind: "file", size: data.byteLength, mimeType: "application/octet-stream", modifiedAt: null };
  }

  async readRange(id, offset, length, options = {}) {
    validateRange(offset, length);
    if (options.signal?.aborted) throw options.signal.reason ?? new Error("Read aborted");
    const data = this.#objects.get(id);
    if (!data) throw new Error("Remote object not found");
    this.#calls.push({ id, offset, length });
    const end = Math.min(offset + length, data.byteLength);
    return { data: data.slice(Math.min(offset, data.byteLength), end), start: offset, end: Math.max(offset, end - 1), totalSize: data.byteLength };
  }
}
