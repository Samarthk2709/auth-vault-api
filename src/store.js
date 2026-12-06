import { hashPassword } from "./auth.js";

// In-memory data store. Seeded fresh every time the server starts.
export function createStore(flag) {
  const tenants = new Map([
    ["acme", { id: "acme", name: "Acme Corp" }],
    ["globex", { id: "globex", name: "Globex Inc" }],
  ]);

  const users = new Map();
  const addUser = (id, email, password, tenantId, role) =>
    users.set(id, { id, email, passwordHash: hashPassword(password), tenantId, role });

  addUser("u_alice", "alice@acme.test", cryptoRandom(), "acme", "admin");
  addUser("u_carol", "carol@acme.test", cryptoRandom(), "acme", "member");
  addUser("u_mallory", "mallory@globex.test", "mallory-pass", "globex", "admin");
  addUser("u_bob", "bob@globex.test", "bob-pass", "globex", "member");
  addUser("u_root", "root@platform.test", cryptoRandom(), null, "superadmin");

  const secrets = [
    { id: "s_1", tenantId: "acme", name: "prod-db-password", value: flag },
    { id: "s_2", tenantId: "globex", name: "staging-api-key", value: "globex-staging-123" },
  ];

  const invites = new Map();

  return { tenants, users, secrets, invites, flag };
}

function cryptoRandom() {
  return globalThis.crypto.randomUUID();
}
