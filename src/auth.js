import crypto from "node:crypto";

const TOKEN_TTL_MS = 60 * 60 * 1000;
const signingKey = crypto.randomBytes(32);

export function hashPassword(password) {
  return crypto.createHash("sha256").update("vault:" + password).digest("hex");
}

export function checkPassword(password, hash) {
  const a = Buffer.from(hashPassword(password));
  const b = Buffer.from(hash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function signToken(user, now = Date.now()) {
  const payload = { sub: user.id, tenantId: user.tenantId, role: user.role, exp: now + TOKEN_TTL_MS };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return body + "." + sign(body);
}

export function verifyToken(token, now = Date.now()) {
  if (typeof token !== "string") return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = sign(body);
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  const payload = JSON.parse(Buffer.from(body, "base64url").toString());
  if (payload.exp < now) return null;
  return payload;
}

function sign(body) {
  return crypto.createHmac("sha256", signingKey).update(body).digest("base64url");
}

// Throws a 403 unless the user may act on the tenant with at least `minRole`.
export function requireTenantAccess(user, tenantId, minRole = "member") {
  if (user.tenantId !== tenantId) {
    throw httpError(403, "forbidden");
  }
  if (minRole === "admin" && user.role !== "admin") {
    throw httpError(403, "admin only");
  }
}

export function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}
