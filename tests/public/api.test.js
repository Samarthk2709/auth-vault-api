import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startApp } from "./helpers.js";

let app;
before(async () => (app = await startApp()));
after(() => app.close());

test("health check", async () => {
  const res = await app.call("GET", "/health");
  assert.equal(res.status, 200);
});

test("login with valid credentials returns a token", async () => {
  assert.ok(await app.login("bob@globex.test", "bob-pass"));
});

test("login with a wrong password is rejected", async () => {
  const res = await app.call("POST", "/api/login", { body: { email: "bob@globex.test", password: "nope" } });
  assert.equal(res.status, 401);
});

test("/api/me returns the current user", async () => {
  const token = await app.login("bob@globex.test", "bob-pass");
  const res = await app.call("GET", "/api/me", { token });
  assert.deepEqual(res.data, { id: "u_bob", email: "bob@globex.test", tenantId: "globex", role: "member" });
});

test("unauthenticated requests get 401", async () => {
  const res = await app.call("GET", "/api/tenants/acme/secrets");
  assert.equal(res.status, 401);
});

test("member can read own tenant secrets", async () => {
  const token = await app.login("bob@globex.test", "bob-pass");
  const res = await app.call("GET", "/api/tenants/globex/secrets", { token });
  assert.equal(res.status, 200);
  assert.equal(res.data[0].name, "staging-api-key");
});

test("member cannot read another tenant's secrets", async () => {
  const token = await app.login("bob@globex.test", "bob-pass");
  const res = await app.call("GET", "/api/tenants/acme/secrets", { token });
  assert.equal(res.status, 403);
});

test("member cannot create secrets", async () => {
  const token = await app.login("bob@globex.test", "bob-pass");
  const res = await app.call("POST", "/api/tenants/globex/secrets", { token, body: { name: "x", value: "y" } });
  assert.equal(res.status, 403);
});

test("admin can create a secret in own tenant", async () => {
  const token = await app.login("mallory@globex.test", "mallory-pass");
  const res = await app.call("POST", "/api/tenants/globex/secrets", { token, body: { name: "new", value: "v" } });
  assert.equal(res.status, 200);
  assert.equal(res.data.tenantId, "globex");
});

test("invite flow creates a member in the inviting tenant", async () => {
  const admin = await app.login("mallory@globex.test", "mallory-pass");
  const invite = await app.call("POST", "/api/tenants/globex/invites", { token: admin, body: {} });
  const accepted = await app.call("POST", "/api/invites/accept", {
    body: { token: invite.data.token, email: "dave@globex.test", password: "dave-pass" },
  });
  const me = await app.call("GET", "/api/me", { token: accepted.data.token });
  assert.equal(me.data.tenantId, "globex");
  assert.equal(me.data.role, "member");
});

test("tenant admin cannot read the platform flag", async () => {
  const token = await app.login("mallory@globex.test", "mallory-pass");
  const res = await app.call("GET", "/api/admin/flag", { token });
  assert.equal(res.status, 403);
});
