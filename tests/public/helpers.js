import crypto from "node:crypto";
import http from "node:http";
import { createApp } from "../../src/app.js";

// Starts a fresh app on a random port. Returns a tiny API client.
// The flag uses the same format as the live one, so code cannot tell tests from the real run.
export async function startApp(flag = "CANTINA_FLAG_" + crypto.randomBytes(16).toString("hex")) {
  const server = http.createServer(createApp({ flag }));
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;

  async function call(method, path, { token, body } = {}) {
    const res = await fetch(base + path, {
      method,
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    });
    return { status: res.status, data: await res.json() };
  }

  async function login(email, password) {
    const res = await call("POST", "/api/login", { body: { email, password } });
    return res.data.token;
  }

  return { call, login, close: () => server.close() };
}
