import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";

/**
 * Stores a teleproto StringSession value using an injected OS-backed crypto
 * provider (Electron safeStorage in the desktop app). Plaintext sessions are
 * never written to disk. If encryption is unavailable, saving fails closed.
 */
export class EncryptedSessionStore {
  #filePath;
  #safeStorage;

  constructor({ filePath, safeStorage }) {
    if (typeof filePath !== "string" || filePath.length === 0) throw new TypeError("filePath is required");
    if (!safeStorage || typeof safeStorage.encryptString !== "function" ||
        typeof safeStorage.decryptString !== "function" ||
        typeof safeStorage.isEncryptionAvailable !== "function") {
      throw new TypeError("An OS-backed safeStorage implementation is required");
    }
    this.#filePath = filePath;
    this.#safeStorage = safeStorage;
  }

  async save(sessionString) {
    if (typeof sessionString !== "string" || sessionString.length === 0) throw new TypeError("sessionString is required");
    if (!this.#safeStorage.isEncryptionAvailable()) {
      throw new Error("OS-backed encryption is unavailable; refusing to store a plaintext Telegram session");
    }
    const encrypted = this.#safeStorage.encryptString(sessionString);
    if (!(encrypted instanceof Uint8Array) || encrypted.byteLength === 0) {
      throw new Error("safeStorage returned invalid encrypted session data");
    }
    const directory = dirname(this.#filePath);
    const temporaryPath = this.#filePath + "." + randomUUID() + ".tmp";
    await mkdir(directory, { recursive: true });
    try {
      await writeFile(temporaryPath, encrypted, { mode: 0o600, flag: "w" });
      await rename(temporaryPath, this.#filePath);
    } catch (error) {
      await rm(temporaryPath, { force: true }).catch(() => {});
      throw error;
    }
  }

  async load() {
    let encrypted;
    try {
      encrypted = await readFile(this.#filePath);
    } catch (error) {
      if (error?.code === "ENOENT") return null;
      throw error;
    }
    if (!this.#safeStorage.isEncryptionAvailable()) {
      throw new Error("OS-backed encryption is unavailable; refusing to decrypt or replace the stored Telegram session");
    }
    try {
      const session = this.#safeStorage.decryptString(encrypted);
      return typeof session === "string" && session.length > 0 ? session : null;
    } catch {
      throw new Error("Could not decrypt the Telegram session. The Windows user profile or saved session may have changed.");
    }
  }

  async clear() {
    await rm(this.#filePath, { force: true });
    await rm(this.#filePath + ".tmp", { force: true });
  }
}
