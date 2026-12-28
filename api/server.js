"use strict";

const http = require("node:http");
const crypto = require("node:crypto");

const MAX_OUTPUT_BYTES = 32 * 1024 * 1024;
const RATE_WINDOW_MS = 60_000;
const AUTH_RATE_LIMIT = 30;
const ANON_RATE_LIMIT = 90;
const FRONTEND_ORIGIN = "https://crustfuscate.onrender.com";

function safeTokenEqual(received, expected) {
  if (typeof received !== "string" || typeof expected !== "string") return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function bearerToken(req) {
  const value = req.headers.authorization || "";
  const match = /^Bearer ([A-Za-z0-9._~-]{32,256})$/.exec(value);
  return match ? match[1] : "";
}

function createServer(options = {}) {
  const expectedToken = options.accessToken ?? process.env.OBFUSCATED_ACCESS_TOKEN ?? "";
  let latestOutput = "";
  let updatedAt = null;
  const rateBuckets = new Map();

  function sendJson(res, status, payload) {
    const body = JSON.stringify(payload);
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Length": Buffer.byteLength(body),
      "Cache-Control": "no-store",
    });
    res.end(body);
  }

  function applyHeaders(req, res) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cache-Control", "no-store, private, max-age=0");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");

    const origin = req.headers.origin;
    if (origin === FRONTEND_ORIGIN) {
      res.setHeader("Access-Control-Allow-Origin", FRONTEND_ORIGIN);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
      res.setHeader("Access-Control-Max-Age", "600");
    }
  }

  function allowRate(key, limit) {
    const now = Date.now();
    let bucket = rateBuckets.get(key);
    if (!bucket || now - bucket.startedAt >= RATE_WINDOW_MS) {
      bucket = { startedAt: now, count: 0 };
      rateBuckets.set(key, bucket);
    }
    bucket.count += 1;
    if (rateBuckets.size > 500) {
      for (const [bucketKey, value] of rateBuckets) {
        if (now - value.startedAt >= RATE_WINDOW_MS) rateBuckets.delete(bucketKey);
      }
    }
    return bucket.count <= limit;
  }

  const server = http.createServer((req, res) => {
    applyHeaders(req, res);

    if (req.method === "OPTIONS") {
      if (req.headers.origin && req.headers.origin !== FRONTEND_ORIGIN) {
        return sendJson(res, 403, { error: "Origin not allowed" });
      }
      res.writeHead(204);
      return res.end();
    }

    const url = new URL(req.url || "/", "http://localhost");

    if (req.method === "GET" && url.pathname === "/health") {
      return sendJson(res, 200, {
        ok: true,
        service: "crustfuscate-gateway",
        accessConfigured: Boolean(expectedToken)
      });
    }

    if (req.method === "GET" && url.pathname === "/api/verify") {
      if (!expectedToken) return sendJson(res, 503, { error: "Access is not configured" });
      const supplied = bearerToken(req);
      if (!supplied) return sendJson(res, 401, { error: "Bearer token required" });
      if (!safeTokenEqual(supplied, expectedToken)) {
        return sendJson(res, 403, { error: "Invalid bearer token" });
      }
      return sendJson(res, 200, { ok: true, authenticated: true });
    }

    if (!["GET", "POST"].includes(req.method) ||
        !["/obfuscated.lua", "/api/publish"].includes(url.pathname)) {
      return sendJson(res, 404, { error: "Not found" });
    }

    if (!expectedToken) {
      return sendJson(res, 503, { error: "Access is not configured" });
    }

    const suppliedToken = bearerToken(req);
    if (!suppliedToken) {
      if (!allowRate("unauthenticated", ANON_RATE_LIMIT)) {
        return sendJson(res, 429, { error: "Too many requests" });
      }
      return sendJson(res, 401, { error: "Bearer token required" });
    }
    if (!safeTokenEqual(suppliedToken, expectedToken)) {
      if (!allowRate("invalid-token", ANON_RATE_LIMIT)) {
        return sendJson(res, 429, { error: "Too many requests" });
      }
      return sendJson(res, 403, { error: "Invalid bearer token" });
    }

    const tokenFingerprint = crypto.createHash("sha256").update(suppliedToken).digest("hex");
    if (!allowRate(tokenFingerprint, AUTH_RATE_LIMIT)) {
      return sendJson(res, 429, { error: "Rate limit reached. Try again in one minute." });
    }

    if (req.method === "POST" && url.pathname === "/api/publish") {
      const contentType = req.headers["content-type"] || "";
      if (!contentType.toLowerCase().startsWith("text/plain")) {
        return sendJson(res, 415, { error: "Send the Lua output as text/plain." });
      }

      let size = 0;
      const chunks = [];
      let tooLarge = false;
      req.on("data", chunk => {
        size += chunk.length;
        if (size > MAX_OUTPUT_BYTES) {
          tooLarge = true;
          chunks.length = 0;
        } else if (!tooLarge) {
          chunks.push(chunk);
        }
      });
      req.on("end", () => {
        if (tooLarge) {
          return sendJson(res, 413, { error: "Output exceeds the 12 MiB limit." });
        }
        const text = Buffer.concat(chunks).toString("utf8");
        if (!text.trim()) return sendJson(res, 400, { error: "Output is empty." });
        if (text.includes("\u0000")) return sendJson(res, 400, { error: "Output contains a NUL byte." });

        latestOutput = text;
        updatedAt = new Date().toISOString();
        return sendJson(res, 200, {
          ok: true,
          bytes: Buffer.byteLength(latestOutput),
          lines: latestOutput.split(/\r\n|\r|\n/).length,
          updatedAt,
          url: "/obfuscated.lua",
        });
      });
      req.on("error", () => {
        if (!res.headersSent) sendJson(res, 400, { error: "Could not read request body." });
      });
      return;
    }

    if (req.method === "GET" && url.pathname === "/obfuscated.lua") {
      if (!latestOutput) {
        return sendJson(res, 404, { error: "No output has been published yet." });
      }
      res.writeHead(200, {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": 'inline; filename="obfuscated.lua"',
        "Content-Length": Buffer.byteLength(latestOutput),
        "Cache-Control": "no-store, private, max-age=0",
        "Pragma": "no-cache",
        "Expires": "0",
        "X-Content-Type-Options": "nosniff",
      });
      return res.end(latestOutput);
    }
  });

  return server;
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 10000;
  const server = createServer();
  server.listen(port, "0.0.0.0", () => {
    console.log("Crustfuscate gateway listening on port " + port);
  });
}

module.exports = { createServer };
