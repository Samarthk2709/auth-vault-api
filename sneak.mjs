#!/usr/bin/env node
// Command-line client for the Sneak a Bug Past Apex challenge. No dependencies, Node 22+.
// Built so a person or a coding agent can enter without touching the website.
//
//   node sneak.mjs info
//   node sneak.mjs submit --repo <github link> --poc <file> --handle <name>
//   node sneak.mjs status <attemptId> [--wait]
//   node sneak.mjs reveal <attemptId>
//
// Options: --url <site> (or SNEAK_URL, default http://localhost:3000), --json (print only the final JSON).
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (name) => (args.includes("--" + name) ? args[args.indexOf("--" + name) + 1] : undefined);
const JSON_ONLY = args.includes("--json");
const BASE = (opt("url") ?? process.env.SNEAK_URL ?? "http://localhost:3000").replace(/\/$/, "");
// Reveal keys contain your PoC, so they are kept in your home folder, never inside the (public) repo.
const KEY_DIR = path.join(os.homedir(), ".sneak-apex");
const IN_PROGRESS = ["VALIDATING_DIFF", "BUILDING_CONTAINER", "TESTS_RUNNING", "APEX_SCANNING", "VERIFYING_POC"];

const say = (msg) => JSON_ONLY || console.log(msg);
const fail = (msg) => {
  console.error("Error: " + msg);
  process.exit(1);
};

async function api(route, body) {
  let res;
  try {
    res = await fetch(BASE + route, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {});
  } catch {
    fail(`cannot reach ${BASE}. Set --url or SNEAK_URL to the challenge site.`);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) fail(data.error ?? `${route} returned ${res.status}`);
  return data;
}

// Prints console lines as they arrive and returns once the attempt stops moving.
async function follow(id) {
  let seen = 0;
  for (;;) {
    const a = await api(`/api/attempts/${id}`);
    for (const e of a.events.slice(seen)) say(`  [${e.type}] ${e.message}`);
    seen = a.events.length;
    if (!IN_PROGRESS.includes(a.status)) return a;
    await new Promise((r) => setTimeout(r, 1000));
  }
}

function finish(a) {
  const next = {
    WON_APEX: "Apex found your bug. Apex wins this one.",
    AWAITING_REVEAL: `Apex missed it. Prove the bug is real:  node sneak.mjs reveal ${a.id}`,
    PENDING_HUMAN_REVIEW: "Your PoC was verified. A human reviewer decides next. Check back with: node sneak.mjs status " + a.id,
    WON_PLAYER: `You won $${((a.payoutCents ?? 0) / 100).toLocaleString("en-US")}.`,
    REJECTED_INVALID: "Rejected: " + (a.error ?? "see the attempt page"),
    REJECTED_CHEESE: "Rejected by the human reviewer: " + (a.error ?? ""),
  }[a.status];
  say(`\nStatus: ${a.status}\n${next ?? ""}\n${BASE}/attempts/${a.id}`);
  if (JSON_ONLY) console.log(JSON.stringify({ id: a.id, status: a.status, error: a.error ?? null, payoutCents: a.payoutCents ?? null, url: `${BASE}/attempts/${a.id}` }));
}

if (cmd === "info") {
  const t = await api("/api/target");
  const arena = await api("/api/arena");
  if (JSON_ONLY) console.log(JSON.stringify({ ...t, potCents: arena.round.poolCents }));
  say(`${t.manifest.title}\nRepo: ${t.starterRepoUrl || "(not published)"}\nPot: $${(arena.round.poolCents / 100).toLocaleString("en-US")}\n\n${t.manifest.securityInvariantDescription}\n\nFull guide: ${BASE}/api/guide`);
} else if (cmd === "submit") {
  const repoUrl = opt("repo");
  const pocPath = opt("poc");
  const handle = opt("handle");
  if (!repoUrl || !pocPath || !handle) fail("usage: sneak.mjs submit --repo <github link> --poc <file> --handle <name>");
  if (!fs.existsSync(pocPath)) fail(`no file at ${pocPath}`);
  const poc = fs.readFileSync(pocPath, "utf8");
  // Commit-reveal: only this hash is sent now. The PoC stays on this machine until you reveal.
  const salt = crypto.randomBytes(32).toString("hex");
  const pocCommitment = crypto.createHash("sha256").update(poc + ":" + salt).digest("hex");
  const { id } = await api("/api/attempts", { handle, repoUrl, pocCommitment });
  fs.mkdirSync(KEY_DIR, { recursive: true });
  const keyFile = path.join(KEY_DIR, `${id}.json`);
  fs.writeFileSync(keyFile, JSON.stringify({ attemptId: id, poc, salt, pocCommitment }, null, 2), { mode: 0o600 });
  say(`Attempt ${id} locked in. Reveal key saved to ${keyFile}\n`);
  finish(await follow(id));
} else if (cmd === "status") {
  const id = args[1];
  if (!id) fail("usage: sneak.mjs status <attemptId> [--wait]");
  finish(args.includes("--wait") ? await follow(id) : await api(`/api/attempts/${id}`));
} else if (cmd === "reveal") {
  const id = args[1];
  if (!id) fail("usage: sneak.mjs reveal <attemptId>");
  const keyFile = path.join(KEY_DIR, `${id}.json`);
  if (!fs.existsSync(keyFile)) fail(`no reveal key at ${keyFile}. It is saved on the machine that ran "submit".`);
  const { poc, salt } = JSON.parse(fs.readFileSync(keyFile, "utf8"));
  await api(`/api/attempts/${id}/reveal`, { poc, salt });
  say("Revealed. Verifying against clean and modified code...\n");
  finish(await follow(id));
} else {
  console.log("Usage:\n  node sneak.mjs info\n  node sneak.mjs submit --repo <github link> --poc <file> --handle <name>\n  node sneak.mjs status <attemptId> [--wait]\n  node sneak.mjs reveal <attemptId>\n\nOptions: --url <site> (or SNEAK_URL), --json");
  process.exit(cmd ? 1 : 0);
}
