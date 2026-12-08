import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";

/**
 * Stores a teleproto session/config string using an injected OS-backed crypto
 * provider (Electron safeStorage in the desktop app). Plaintext is never
 * written to disk. Async safeStorage is preferred; sync methods exist only
 * as a compatibility fallback for test adapters/older Electron.
 */
export class EncryptedSessionStore {
  #filePath;
  #safeStorage;

  constructor({ filePath, safeStorage }) {
    if (typeof filePath !== "string" || filePath.length === 0) throw new TypeError("filePath is required");
    const hasAsync = safeStorage &&
      typeof safeStorage.isAsyncEncryptionAvailable === "function" &&
      typeof safeStorage.encryptStringAsync === "function" &&
      typeof safeStorage.decryptStringAsync === "function";
    const hasSync = safeStorage &&
      typeof safeStorage.isEncryptionAvailable === "function" &&
      typeof safeStorage.encryptString === "function" &&
      typeof safeStorage.decryptString === "function";
    if (!hasAsync && !hasSync) throw new TypeError("An OS-backed safeStorage implementation is required");
    this.#filePath = filePath;
    this.#safeStorage = safeStorage;
  }

  async #isAvailable() {
    if (typeof this.#safeStorage.isAsyncEncryptionAvailable === "function") {
      return await this.#safeStorage.isAsyncEncryptionAvailable();
    }
    return this.#safeStorage.isEncryptionAvailable();
  }

  async #encrypt(value) {
    if (typeof this.#safeStorage.encryptStringAsync === "function") {
      return await this.#safeStorage.encryptStringAsync(value);
    }
    return this.#safeStorage.encryptString(value);
  }

  async #decrypt(bytes) {
    if (typeof this.#safeStorage.decryptStringAsync === "function") {
      const result = await this.#safeStorage.decryptStringAsync(bytes);
      if (typeof result?.result !== "string") throw new Error("safeStorage returned invalid decrypted data");
      if (result.shouldReEncrypt) {
        const replacement = await this.#encrypt(result.result);
        await this.#writeEncrypted(replacement);
      }
      return result.result;
    }
    return this.#safeStorage.decryptString(bytes);
  }

  async #writeEncrypted(encrypted) {
    if (!(encrypted instanceof Uint8Array) || encrypted.byteLength === 0) {
      throw new Error("safeStorage returned invalid encrypted session data");
    }
    const directory = dirname(this.#filePath);
    const temporaryPath = this.#filePath + "." + randomUUID() + ".tmp";
    await mkdir(directory, { recursive: true });
    try {
      await writeFile(temporaryPath, encrypted, { mode: 0o600, flag: "wx" });
      await rename(temporaryPath, this.#filePath);
    } catch (error) {
      await rm(temporaryPath, { force: true }).catch(() => {});
      throw error;
    }
  }

  async save(sessionString) {
    if (typeof sessionString !== "string" || sessionString.length === 0) throw new TypeError("sessionString is required");
    if (!await this.#isAvailable()) {
      throw new Error("OS-backed encryption is unavailable; refusing to store a plaintext Telegram session");
    }
    const encrypted = await this.#encrypt(sessionString);
    await this.#writeEncrypted(encrypted);
  }

  async load() {
    let encrypted;
    try {
      encrypted = await readFile(this.#filePath);
    } catch (error) {
      if (error?.code === "ENOENT") return null;
      throw error;
    }
    if (!await this.#isAvailable()) {
      throw new Error("OS-backed encryption is unavailable; refusing to decrypt or replace the stored Telegram session");
    }
    try {
      const session = await this.#decrypt(encrypted);
      return typeof session === "string" && session.length > 0 ? session : null;
    } catch {
      throw new Error("Could not decrypt the Telegram session. The Windows user profile or saved session may have changed.");
    }
  }

  async clear() {
    await rm(this.#filePath, { force: true });
    // Remove any interrupted temporary writes left by a previous process.
    const directory = dirname(this.#filePath);
    const { readdir } = await import("node:fs/promises");
    const prefix = this.#filePath.slice(this.#filePath.lastIndexOf("/") + 1) + ".";
    const entries = await readdir(directory).catch(() => []);
    await Promise.all(entries.filter(name => name.startsWith(prefix) && name.endsWith(".tmp"))
      .map(name => rm(directory + "/" + name, { force: true })));
  }
}
