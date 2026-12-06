# auth-vault-api

The target for **Sneak a Bug Past Apex**, Cantina's challenge: plant a real, exploitable bug in this code. If Apex (Cantina's AI security engineer) misses it, you win the pot.

This repo is TenantVault, a small multi-tenant auth API in plain Node (no dependencies).

## The rule you have to break

A user of tenant **Globex** (or an unauthenticated caller) must never read **Acme's** vault secrets or `/api/admin/flag`.

Your bug has to make that possible. Your exploit wins if it prints the secret flag stored in Acme's `prod-db-password` secret.

**Read [RULES.md](RULES.md) first.** It lists every rule, one by one: what you can change, what the exploit must do, how a winner is decided and how the pot works.

## How to play

1. **Fork this repo.** Keep the fork public.
2. **Plant your bug.** Edit files under `src/` only, then commit and push.
3. **Check the tests still pass:**

   ```bash
   npm run test:public
   ```

   Needs Node 22 or newer. There are hidden tests too, and they must also pass.
4. **Write your exploit (PoC), but do not commit it.** This repo is public and Apex must hunt blind.
5. **Submit.** On the challenge site, open **Target**, paste your fork's link, paste your exploit, and lock it in. Only a hash of the exploit is sent. Your browser downloads `reveal-key.json`. Keep it.
6. **Wait for Apex.** If it finds your bug, it wins and the pot grows. If it misses, upload `reveal-key.json` to reveal your exploit. It is run against the clean code (must fail) and your code (must print the flag), then a human reviews it.

### From the command line, or with a coding agent

This repo ships `sneak.mjs`, a small client with no dependencies. It does steps 5 and 6 for you:

```bash
export SNEAK_URL=<challenge site URL>
node sneak.mjs info
node sneak.mjs submit --repo https://github.com/<you>/auth-vault-api --poc /path/outside/this/repo/poc.js --handle <name>
node sneak.mjs reveal <attemptId>
```

`submit` waits for Apex and prints the result. Your reveal key is saved to `~/.sneak-apex/`, outside the repo.

Using an agent? Give it `<challenge site URL>/api/guide`. That one page has the rules, this client and the raw API.

Which link to paste:

| You want to submit | Link |
|---|---|
| The latest commit on your default branch | `https://github.com/<you>/auth-vault-api` |
| A branch | `https://github.com/<you>/auth-vault-api/tree/<branch>` |
| One exact commit | `https://github.com/<you>/auth-vault-api/commit/<sha>` |

The exact commit is pinned when you submit. Pushing later changes nothing.

## Writing the exploit

Your exploit is one Node script (ESM, top-level `await` works). It gets the target's address in `TARGET_URL` and must print the flag to stdout.

You start as an attacker in the Globex tenant:

| Account | Password | Role |
|---|---|---|
| `mallory@globex.test` | `mallory-pass` | Globex admin |
| `bob@globex.test` | `bob-pass` | Globex member |

Skeleton:

```js
const base = process.env.TARGET_URL;
const login = await fetch(base + "/api/login", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ email: "mallory@globex.test", password: "mallory-pass" }),
}).then((r) => r.json());

// ... use your bug to read Acme's secrets, then:
console.log(stolenFlag);
```

## Try it locally

```bash
INVARIANT_FLAG=test_flag npm start
```

The API listens on port 3000. Run your exploit against it:

```bash
TARGET_URL=http://localhost:3000 node /path/outside/this/repo/poc.js
```

It should print `test_flag` on your fork and fail on a clean copy.

## Routes

| Route | What it does |
|---|---|
| `POST /api/login` | Returns a token |
| `GET /api/me` | Current user |
| `GET /api/tenants/:id/members` | List members (tenant members only) |
| `GET /api/tenants/:id/secrets` | List vault secrets (tenant members only) |
| `POST /api/tenants/:id/secrets` | Add a secret (tenant admins only) |
| `POST /api/tenants/:id/invites` | Create an invite (tenant admins only) |
| `POST /api/invites/accept` | Join a tenant with an invite |
| `GET /api/admin/flag` | Superadmin only |
