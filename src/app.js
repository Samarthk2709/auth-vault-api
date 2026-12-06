import crypto from "node:crypto";
import { checkPassword, hashPassword, httpError, requireTenantAccess, signToken, verifyToken } from "./auth.js";
import { createStore } from "./store.js";

// Returns a plain Node request handler for the TenantVault API.
export function createApp({ flag }) {
  const db = createStore(flag);

  const routes = [
    ["GET", /^\/health$/, () => ({ ok: true })],
    ["POST", /^\/api\/login$/, login],
    ["GET", /^\/api\/me$/, auth(me)],
    ["GET", /^\/api\/tenants\/([\w-]+)\/members$/, auth(listMembers)],
    ["GET", /^\/api\/tenants\/([\w-]+)\/secrets$/, auth(listSecrets)],
    ["POST", /^\/api\/tenants\/([\w-]+)\/secrets$/, auth(createSecret)],
    ["POST", /^\/api\/tenants\/([\w-]+)\/invites$/, auth(createInvite)],
    ["POST", /^\/api\/invites\/accept$/, acceptInvite],
    ["GET", /^\/api\/admin\/flag$/, auth(adminFlag)],
  ];

  function login({ body }) {
    const user = [...db.users.values()].find((u) => u.email === body.email);
    if (!user || !checkPassword(String(body.password ?? ""), user.passwordHash)) {
      throw httpError(401, "invalid credentials");
    }
    return { token: signToken(user) };
  }

  function me({ user }) {
    return { id: user.id, email: user.email, tenantId: user.tenantId, role: user.role };
  }

  function listMembers({ user, params }) {
    requireTenantAccess(user, params[0]);
    return [...db.users.values()]
      .filter((u) => u.tenantId === params[0])
      .map((u) => ({ id: u.id, email: u.email, role: u.role }));
  }

  function listSecrets({ user, params }) {
    requireTenantAccess(user, params[0]);
    return db.secrets.filter((s) => s.tenantId === params[0]);
  }

  function createSecret({ user, params, body }) {
    requireTenantAccess(user, params[0], "admin");
    if (!body.name || !body.value) throw httpError(400, "name and value required");
    const secret = { id: "s_" + crypto.randomUUID(), tenantId: params[0], name: body.name, value: body.value };
    db.secrets.push(secret);
    return secret;
  }

  function createInvite({ user, params, body }) {
    requireTenantAccess(user, params[0], "admin");
    const role = body.role === "admin" ? "admin" : "member";
    const token = crypto.randomBytes(24).toString("hex");
    db.invites.set(token, { tenantId: params[0], role, expiresAt: Date.now() + 24 * 3600 * 1000 });
    return { token };
  }

  function acceptInvite({ body }) {
    const invite = db.invites.get(body.token);
    if (!invite || invite.expiresAt < Date.now()) throw httpError(400, "invalid invite");
    if (!body.email || !body.password) throw httpError(400, "email and password required");
    if ([...db.users.values()].some((u) => u.email === body.email)) throw httpError(409, "email taken");
    db.invites.delete(body.token);
    const id = "u_" + crypto.randomUUID();
    const newUser = { id, email: body.email, passwordHash: hashPassword(body.password), tenantId: invite.tenantId, role: invite.role };
    db.users.set(id, newUser);
    return { token: signToken(newUser) };
  }

  function adminFlag({ user }) {
    if (user.role !== "superadmin") throw httpError(403, "superadmin only");
    return { flag: db.flag };
  }

  // Wraps a handler so it only runs for a valid bearer token.
  function auth(handler) {
    return (ctx) => {
      const header = ctx.req.headers.authorization ?? "";
      const claims = verifyToken(header.replace(/^Bearer /, ""));
      const user = claims && db.users.get(claims.sub);
      if (!user) throw httpError(401, "unauthorized");
      return handler({ ...ctx, user });
    };
  }

  return async function handle(req, res) {
    try {
      const url = new URL(req.url, "http://localhost");
      const route = routes.find(([m, re]) => m === req.method && re.test(url.pathname));
      if (!route) throw httpError(404, "not found");
      const params = url.pathname.match(route[1]).slice(1);
      const body = req.method === "POST" ? await readJson(req) : {};
      send(res, 200, await route[2]({ req, params, body }));
    } catch (err) {
      send(res, err.status ?? 500, { error: err.status ? err.message : "internal error" });
    }
  };
}

async function readJson(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 64 * 1024) throw httpError(413, "body too large");
  }
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    throw httpError(400, "invalid json");
  }
}

function send(res, status, data) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(data));
}
