/**
 * Provider-neutral storage contract.
 * Providers return metadata and byte ranges; callers must not assume that
 * remote objects are fully downloaded or locally available.
 */
export class StorageProvider {
  async list(_parentId = null, _options = {}) { throw new Error("StorageProvider.list() must be implemented"); }
  async stat(_id) { throw new Error("StorageProvider.stat() must be implemented"); }
  async readRange(_id, _offset, _length, _options = {}) { throw new Error("StorageProvider.readRange() must be implemented"); }
  async close() {}
}

export function validateRange(offset, length) {
  if (!Number.isSafeInteger(offset) || offset < 0) throw new RangeError("offset must be a non-negative safe integer");
  if (!Number.isSafeInteger(length) || length <= 0) throw new RangeError("length must be a positive safe integer");
  if (!Number.isSafeInteger(offset + length)) throw new RangeError("requested range exceeds safe integer bounds");
}
