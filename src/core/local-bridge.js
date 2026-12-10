import { createServer } from "node:http";
import { randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Local-only HTTP bridge for Windows filesystem and media clients.
 * It accepts one bounded byte range per request and never serves whole objects.
 */
export async function createLocalBridge({
  provider,
  cache,
  maxRangeBytes = 8 * 1024 * 1024
}) {
  if (!provider || typeof provider.list !== "function" || typeof provider.stat !== "function") {
    throw new TypeError("A storage provider is required");
  }
  if (!cache || typeof cache.read !== "function") throw new TypeError("A range cache is required");
  if (!Number.isSafeInteger(maxRangeBytes) || maxRangeBytes <= 0) throw new RangeError("maxRangeBytes must be positive");

  const token = randomBytes(32).toString("base64url");
  const expected = Buffer.from(token, "utf8");

  function authorized(request) {
    const header = request.headers.authorization || "";
    if (!header.startsWith("Bearer ")) return false;
    const actual = Buffer.from(header.slice(7), "utf8");
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }

  function sendJson(response, status, body, extraHeaders = {}) {
    const payload = Buffer.from(JSON.stringify(body));
    response.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Length": payload.length,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders
    });
    response.end(payload);
  }

  const server = createServer({ maxHeaderSize: 8 * 1024 }, async (request, response) => {
    const controller = new AbortController();
    const abort = () => {
      if (!response.writableEnded) controller.abort(new Error("Local bridge client disconnected"));
    };
    request.once("aborted", abort);
    response.once("close", abort);

    try {
      const remote = request.socket.remoteAddress;
      if (remote !== "127.0.0.1" && remote !== "::1" && remote !== "::ffff:127.0.0.1") {
        sendJson(response, 403, { error: "loopback_only" });
        return;
      }
      if (!authorized(request)) {
        sendJson(response, 401, { error: "unauthorized" });
        return;
      }
      if (request.method !== "GET" && request.method !== "HEAD") {
        sendJson(response, 405, { error: "method_not_allowed" }, { Allow: "GET, HEAD" });
        return;
      }

      const url = new URL(request.url || "/", "http://127.0.0.1");
      if (url.pathname === "/v1/status" && request.method === "GET") {
        sendJson(response, 200, { ok: true });
        return;
      }
      if (url.pathname === "/v1/files" && request.method === "GET") {
        const entries = await provider.list(null, { signal: controller.signal });
        if (controller.signal.aborted) return;
        sendJson(response, 200, { files: entries });
        return;
      }

      const match = url.pathname.match(/^\/v1\/files\/([^/]+)$/);
      if (match && (request.method === "GET" || request.method === "HEAD")) {
        let id;
        try {
          id = decodeURIComponent(match[1]);
        } catch {
          sendJson(response, 400, { error: "invalid_file_id" });
          return;
        }
        const entry = await provider.stat(id);
        if (entry.kind !== "file" || !Number.isSafeInteger(entry.size) || entry.size < 0) {
          sendJson(response, 404, { error: "file_not_found" });
          return;
        }
        response.setHeader("Accept-Ranges", "bytes");
        response.setHeader("Cache-Control", "no-store");
        response.setHeader("X-Content-Type-Options", "nosniff");
        response.setHeader("Content-Type", entry.mimeType || "application/octet-stream");
        if (request.method === "HEAD") {
          response.writeHead(200, { "Content-Length": entry.size });
          response.end();
          return;
        }
        const range = request.headers.range;
        const parsed = typeof range === "string" && range.match(/^bytes=(\d+)-(\d*)$/);
        if (!parsed) {
          response.setHeader("Content-Range", "bytes */" + entry.size);
          sendJson(response, 416, { error: "range_required" });
          return;
        }
        const start = Number(parsed[1]);
        const requestedEnd = parsed[2] ? Number(parsed[2]) : Math.min(entry.size - 1, start + maxRangeBytes - 1);
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(requestedEnd) ||
            start < 0 || requestedEnd < start || start >= entry.size ||
            requestedEnd >= entry.size || requestedEnd - start + 1 > maxRangeBytes) {
          response.setHeader("Content-Range", "bytes */" + entry.size);
          sendJson(response, 416, { error: "range_not_satisfiable", maxRangeBytes });
          return;
        }
        const length = requestedEnd - start + 1;
        const data = await cache.read(id, start, length, { signal: controller.signal });
        if (controller.signal.aborted) return;
        if (data.byteLength !== length) {
          response.setHeader("Content-Range", "bytes */" + entry.size);
          sendJson(response, 502, { error: "short_remote_read" });
          return;
        }
        response.writeHead(206, {
          "Content-Range": "bytes " + start + "-" + requestedEnd + "/" + entry.size,
          "Content-Length": data.byteLength
        });
        response.end(Buffer.from(data));
        return;
      }

      sendJson(response, 404, { error: "not_found" });
    } catch {
      if (controller.signal.aborted || response.destroyed) return;
      if (!response.headersSent) sendJson(response, 502, { error: "upstream_read_failed" });
      else response.destroy();
    }
  });

  // Keep the local helper resistant to slow-header and connection-exhaustion attacks.
  server.headersTimeout = 10_000;
  server.requestTimeout = 15_000;
  server.timeout = 30_000;
  server.keepAliveTimeout = 1_000;
  server.maxHeadersCount = 32;
  server.maxConnections = 32;
  server.maxRequestsPerSocket = 100;

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  return {
    url: "http://127.0.0.1:" + address.port,
    token,
    close: () => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
  };
}
