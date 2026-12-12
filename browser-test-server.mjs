/**
 * Alleen voor lokale browser-tests. Dit bestand is geen Vercel API-route.
 * Vereist de Firebase Auth- en Realtime Database-emulators op localhost.
 * Test-pincodes zijn uitsluitend testwaarden en werken nooit op productie.
 */
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generateKeyPairSync } from "node:crypto";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT || 4173);
const PROJECT_ID = "demo-padel-schema";
const AUTH_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const DB_HOST = process.env.FIREBASE_DATABASE_EMULATOR_HOST || "127.0.0.1:9000";

if (AUTH_HOST !== "127.0.0.1:9099" || DB_HOST !== "127.0.0.1:9000") {
  throw new Error("Testserver geweigerd: uitsluitend lokale Firebase-emulators zijn toegestaan.");
}
if (process.env.FIREBASE_DATABASE_URL && !/^http:\/\/127\.0\.0\.1:9000\//.test(process.env.FIREBASE_DATABASE_URL)) {
  throw new Error("Testserver geweigerd: database-URL is niet lokaal.");
}

const { privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" }
});
const { initializeApp, cert } = await import("firebase-admin/app");
const { getAuth } = await import("firebase-admin/auth");
initializeApp({
  projectId: PROJECT_ID,
  credential: cert({
    projectId: PROJECT_ID,
    clientEmail: "local-test@demo-padel-schema.iam.gserviceaccount.com",
    privateKey
  })
});

const TEST_PIN = "246810";
const ROBERT_TEST_PIN = "864209";
const mime = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json"
};
const sendJson = (res, status, body) => {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
};
async function readBody(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 16_384) throw new Error("Request te groot.");
  }
  return raw ? JSON.parse(raw) : {};
}
async function handle(req, res) {
  const url = new URL(req.url, `http://${HOST}:${PORT}`);
  if (url.pathname === "/__test/health") {
    return sendJson(res, 200, { ok: true, mode: "local-emulators-only", projectId: PROJECT_ID });
  }
  if (url.pathname.startsWith("/api/")) {
    if (req.method !== "POST") return sendJson(res, 405, { error: "Alleen POST." });
    let body;
    try { body = await readBody(req); } catch { return sendJson(res, 400, { error: "Ongeldige JSON." }); }

    if (url.pathname === "/api/login") {
      const pin = typeof body.pin === "string" ? body.pin.trim() : "";
      const robert = body.robert === true;
      if ((robert && pin !== ROBERT_TEST_PIN) || (!robert && pin !== TEST_PIN)) {
        return sendJson(res, 401, { error: "Onjuiste pincode." });
      }
      const rawDeviceId = typeof body.deviceId === "string" ? body.deviceId : "browser-test-device";
      const deviceId = rawDeviceId.replace(/[^A-Za-z0-9-]/g, "").slice(0, 64) || "browser-test-device";
      const uid = `test_${deviceId}`;
      const token = await getAuth().createCustomToken(uid, robert ? { lid: true, robert: true } : { lid: true });
      return sendJson(res, 200, { token, robert });
    }
    if (url.pathname === "/api/notify") {
      return sendJson(res, 200, { success: false, testMode: true, status: "Push is in lokale tests uitgeschakeld." });
    }
    if (url.pathname === "/api/test-push") {
      const header = req.headers.authorization || "";
      if (!header.startsWith("Bearer ")) return sendJson(res, 401, { error: "Niet ingelogd." });
      try {
        const decoded = await getAuth().verifyIdToken(header.slice(7));
        if (decoded.robert !== true) return sendJson(res, 403, { error: "Alleen voor Robert." });
      } catch {
        return sendJson(res, 401, { error: "Niet ingelogd." });
      }
      return sendJson(res, 200, { successCount: 0, failureCount: 0, testMode: true, status: "Push is in lokale tests uitgeschakeld." });
    }
    return sendJson(res, 404, { error: "Onbekende lokale API-route." });
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405); return res.end();
  }
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end(); }
  if (pathname === "/") pathname = "/index.html";
  const target = path.resolve(ROOT, `.${pathname}`);
  if (!target.startsWith(ROOT + path.sep) && target !== ROOT) {
    res.writeHead(403); return res.end();
  }
  try {
    const data = await fs.readFile(target);
    res.writeHead(200, { "content-type": mime[path.extname(target)] || "application/octet-stream", "cache-control": "no-store" });
    if (req.method === "HEAD") return res.end();
    return res.end(data);
  } catch {
    res.writeHead(404); return res.end("Niet gevonden.");
  }
}
const server = http.createServer((req, res) => {
  handle(req, res).catch(error => {
    console.error("Lokale testserver:", error);
    if (!res.headersSent) sendJson(res, 500, { error: "Lokale testserverfout." });
    else res.destroy();
  });
});
server.listen(PORT, HOST, () => console.log(`Lokale Padelschema-testserver: http://${HOST}:${PORT}`));
