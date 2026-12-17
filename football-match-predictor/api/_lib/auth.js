/* ==========================================================================
   api/_lib/auth.js — Full-Site Private ACCESS_PIN & Vercel Cron Auth
   ========================================================================== */
import crypto from "node:crypto";

export function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  res.end(JSON.stringify(payload));
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isPinRequired() {
  return Boolean((process.env.ACCESS_PIN || "").trim());
}

export function isPinValid(req) {
  const expected = (process.env.ACCESS_PIN || "").trim();
  if (!expected) return true;
  const provided = String(req.headers["x-access-pin"] || "").trim();
  if (!provided) return false;
  return safeEqual(provided, expected);
}

export function isCronAuthorized(req) {
  const cronSecret = (process.env.CRON_SECRET || "").trim();
  if (cronSecret) {
    const authHeader = String(req.headers["authorization"] || "");
    return safeEqual(authHeader, "Bearer " + cronSecret);
  }
  // When CRON_SECRET is not configured, Vercel Cron requests carry x-vercel-cron header
  return Boolean(req.headers["x-vercel-cron"]);
}

/**
 * Enforce full-site private access on every API route.
 * Returns true if authorized; otherwise sends 401 and returns false.
 */
export function requirePrivateAccess(req, res, opts = {}) {
  if (opts.allowCron && isCronAuthorized(req)) {
    return true;
  }
  if (!isPinValid(req)) {
    sendJson(res, 401, {
      ok: false,
      error: "UNAUTHORIZED",
      pinRequired: true,
      message: "請輸入私人存取密碼 (ACCESS_PIN) 解鎖。"
    });
    return false;
  }
  return true;
}

export async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    return req.body ? JSON.parse(req.body) : {};
  }
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 2 * 1024 * 1024) {
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}
