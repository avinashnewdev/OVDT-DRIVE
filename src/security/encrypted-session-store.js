import { mkdir, readFile, rename, rm, writeFile, readdir } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { randomUUID } from "node:crypto";

/**
 * Stores a Telegram session using Electron's asynchronous OS-backed safeStorage.
 * The renderer never receives the session and plaintext is never written to disk.
 */
export class EncryptedSessionStore {
  #filePath;
  #safeStorage;

  constructor({ filePath, safeStorage }) {
    if (typeof filePath !== "string" || filePath.length === 0) throw new TypeError("filePath is required");
    if (!safeStorage ||
        typeof safeStorage.isAsyncEncryptionAvailable !== "function" ||
        typeof safeStorage.encryptStringAsync !== "function" ||
        typeof safeStorage.decryptStringAsync !== "function") {
      throw new TypeError("Electron asynchronous safeStorage APIs are required");
    }
    this.#filePath = filePath;
    this.#safeStorage = safeStorage;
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
    if (!await this.#safeStorage.isAsyncEncryptionAvailable()) {
      throw new Error("OS-backed encryption is unavailable; refusing to store a plaintext Telegram session");
    }
    const encrypted = await this.#safeStorage.encryptStringAsync(sessionString);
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
    if (!await this.#safeStorage.isAsyncEncryptionAvailable()) {
      throw new Error("OS-backed encryption is unavailable; refusing to decrypt or replace the stored Telegram session");
    }
    try {
      const result = await this.#safeStorage.decryptStringAsync(encrypted);
      if (typeof result?.result !== "string") throw new Error("safeStorage returned invalid decrypted data");
      if (result.shouldReEncrypt) {
        const replacement = await this.#safeStorage.encryptStringAsync(result.result);
        await this.#writeEncrypted(replacement);
      }
      return result.result.length > 0 ? result.result : null;
    } catch {
      throw new Error("Could not decrypt the Telegram session. The Windows user profile or saved session may have changed.");
    }
  }

  async clear() {
    await rm(this.#filePath, { force: true });
    const directory = dirname(this.#filePath);
    const prefix = basename(this.#filePath) + ".";
    const entries = await readdir(directory).catch(() => []);
    await Promise.all(entries.filter(name => name.startsWith(prefix) && name.endsWith(".tmp"))
      .map(name => rm(join(directory, name), { force: true })));
  }
}
