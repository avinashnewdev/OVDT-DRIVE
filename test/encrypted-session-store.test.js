import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { EncryptedSessionStore } from "../src/security/encrypted-session-store.js";

function fakeSafeStorage() {
  return {
    isAsyncEncryptionAvailable: async () => true,
    encryptStringAsync: async value => Buffer.from("encrypted:" + value, "utf8"),
    decryptStringAsync: async bytes => {
      const value = Buffer.from(bytes).toString("utf8");
      if (!value.startsWith("encrypted:")) throw new Error("invalid ciphertext");
      return { result: value.slice("encrypted:".length), shouldReEncrypt: false };
    }
  };
}

test("stores encrypted bytes and reloads the original session", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ovdt-session-"));
  try {
    const filePath = join(dir, "telegram-session.bin");
    const store = new EncryptedSessionStore({ filePath, safeStorage: fakeSafeStorage() });
    await store.save("test-session-secret");
    const raw = await readFile(filePath, "utf8");
    assert.equal(raw, "encrypted:test-session-secret");
    assert.equal(await store.load(), "test-session-secret");
    await store.clear();
    assert.equal(await store.load(), null);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("refuses to save when OS encryption is unavailable", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ovdt-session-"));
  try {
    const safeStorage = { ...fakeSafeStorage(), isAsyncEncryptionAvailable: async () => false };
    const store = new EncryptedSessionStore({ filePath: join(dir, "session.bin"), safeStorage });
    await assert.rejects(store.save("secret"), /refusing to store a plaintext/i);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("does not decrypt when OS encryption is unavailable", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ovdt-session-"));
  try {
    const filePath = join(dir, "session.bin");
    await writeFile(filePath, "ciphertext");
    const safeStorage = { ...fakeSafeStorage(), isAsyncEncryptionAvailable: async () => false };
    const store = new EncryptedSessionStore({ filePath, safeStorage });
    await assert.rejects(store.load(), /refusing to decrypt/i);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("requires asynchronous safeStorage instead of deprecated synchronous APIs", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ovdt-session-"));
  try {
    assert.throws(() => new EncryptedSessionStore({
      filePath: join(dir, "session.bin"),
      safeStorage: {
        isEncryptionAvailable: () => true,
        encryptString: value => Buffer.from(value),
        decryptString: bytes => Buffer.from(bytes).toString("utf8")
      }
    }), /asynchronous safeStorage APIs are required/i);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("prefers async safeStorage and re-encrypts after key rotation", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ovdt-session-"));
  try {
    let available = true;
    const asyncSafeStorage = {
      isAsyncEncryptionAvailable: async () => available,
      encryptStringAsync: async value => Buffer.from("v2:" + value, "utf8"),
      decryptStringAsync: async bytes => {
        const value = Buffer.from(bytes).toString("utf8");
        if (value.startsWith("v1:")) return { result: value.slice(3), shouldReEncrypt: true };
        if (!value.startsWith("v2:")) throw new Error("invalid ciphertext");
        return { result: value.slice(3), shouldReEncrypt: false };
      }
    };
    const filePath = join(dir, "session.bin");
    const store = new EncryptedSessionStore({ filePath, safeStorage: asyncSafeStorage });
    await writeFile(filePath, Buffer.from("v1:rotated-session", "utf8"));
    assert.equal(await store.load(), "rotated-session");
    assert.equal(await readFile(filePath, "utf8"), "v2:rotated-session");
    available = false;
    await assert.rejects(store.save("no-plaintext"), /OS-backed encryption is unavailable/i);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
