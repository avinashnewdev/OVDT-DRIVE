import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { EncryptedSessionStore } from "../src/security/encrypted-session-store.js";

function fakeSafeStorage() {
  return {
    isEncryptionAvailable: () => true,
    encryptString: value => Buffer.from("encrypted:" + value, "utf8"),
    decryptString: bytes => {
      const value = Buffer.from(bytes).toString("utf8");
      if (!value.startsWith("encrypted:")) throw new Error("invalid ciphertext");
      return value.slice("encrypted:".length);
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
    const safeStorage = { ...fakeSafeStorage(), isEncryptionAvailable: () => false };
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
    await (await import("node:fs/promises")).writeFile(filePath, "ciphertext");
    const safeStorage = { ...fakeSafeStorage(), isEncryptionAvailable: () => false };
    const store = new EncryptedSessionStore({ filePath, safeStorage });
    await assert.rejects(store.load(), /refusing to decrypt/i);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
