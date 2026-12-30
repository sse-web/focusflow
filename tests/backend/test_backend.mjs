#!/usr/bin/env node
/**
 * Backend & sync unit tests (zero external dependencies).
 * Run from the repository root:  node tests/backend/test_backend.mjs
 */
import assert from "node:assert/strict";
import { createStore } from "../../token-proxy/lib/storage.mjs";
import { sync } from "../../token-proxy/lib/sync.mjs";
import { lbKey } from "../../socket-server/module.mjs";
import { createSocial } from "../../token-proxy/lib/social.mjs";

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log("PASS " + name);
    passed++;
  } catch (e) {
    console.error("FAIL " + name + " -> " + (e?.message || e));
    failed++;
  }
}

await test("sync accepts all core + extras + plugin option key prefixes", async () => {
  const store = createStore({ SYNC_STORAGE: "memory" });
  const now = Date.now();
  const records = [
    { k: "t:task1", v: { id: "task1", title: "Physics" }, u: now },
    { k: "s:sess1", v: { id: "sess1", minutes: 25 }, u: now },
    { k: "g:Math", v: { name: "Math", color: "#4F46E5" }, u: now },
    { k: "e:exam1", v: { id: "exam1", name: "JEE" }, u: now },
    { k: "o:Math", v: 180, u: now },
    { k: "p:settings", v: { lang: "en" }, u: now },
    { k: "p:extras", v: { palette: "amoled", chime: true }, u: now },
    { k: "c:chap1", v: { id: "chap1", done: true }, u: now },
    { k: "h:hab1", v: { id: "hab1", name: "Revise" }, u: now },
    { k: "n:note1", v: { id: "note1", q: "F=ma" }, u: now },
    { k: "r:park1", v: { id: "park1", text: "Check email" }, u: now },
    { k: "k:habits", v: { compact: true }, u: now },
  ];
  const res = await sync(store, "user_a", { since: 0, records });
  assert.equal(res.status, 200);
  assert.equal(res.body.rev, records.length);

  // Second device pulls everything from rev 0
  const pull = await sync(store, "user_a", { since: 0, records: [] });
  assert.equal(pull.status, 200);
  assert.equal(pull.body.records.length, records.length);
});

await test("sync enforces newest-edit-wins and returns newer server record on conflict", async () => {
  const store = createStore({ SYNC_STORAGE: "memory" });
  const t1 = 1_700_000_000_000;
  const t2 = t1 + 5000;
  await sync(store, "user_b", { since: 0, records: [{ k: "t:1", v: { title: "Newer" }, u: t2 }] });

  // Stale client pushes an older timestamp
  const stale = await sync(store, "user_b", { since: 1, records: [{ k: "t:1", v: { title: "Older" }, u: t1 }] });
  assert.equal(stale.status, 200);
  assert.equal(stale.body.records.length, 1);
  assert.equal(stale.body.records[0].v.title, "Newer");
});

await test("sync supports tombstones (null values) for deletions", async () => {
  const store = createStore({ SYNC_STORAGE: "memory" });
  const t1 = 1_700_000_000_000;
  await sync(store, "user_c", { since: 0, records: [{ k: "h:1", v: { name: "Run" }, u: t1 }] });
  const del = await sync(store, "user_c", { since: 1, records: [{ k: "h:1", v: null, u: t1 + 1000 }] });
  assert.equal(del.status, 200);
  const pull = await sync(store, "user_c", { since: 0, records: [] });
  assert.equal(pull.body.records[0].v, null);
});

await test("sync rejects invalid key prefixes and malformed timestamps", async () => {
  const store = createStore({ SYNC_STORAGE: "memory" });
  const badKey = await sync(store, "user_d", { since: 0, records: [{ k: "z:bad", v: {}, u: Date.now() }] });
  assert.equal(badKey.status, 400);
  assert.equal(badKey.body.error, "invalid_key");

  const badTime = await sync(store, "user_d", { since: 0, records: [{ k: "t:1", v: {}, u: -5 }] });
  assert.equal(badTime.status, 400);
  assert.equal(badTime.body.error, "invalid_time");
});

await test("tokenHandler rejects invalid redirect_uri and unsupported grant_type", async () => {
  process.env.CLIENT_ID = "test-client";
  process.env.CLIENT_SECRET = "test-secret";
  process.env.SYNC_STORAGE = "memory";
  const { tokenHandler } = await import("../../token-proxy/lib/handlers.mjs");

  const badGrant = await tokenHandler(new Request("https://example.com/api/ff", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.1" },
    body: JSON.stringify({ grant_type: "client_credentials" }),
  }));
  assert.equal(badGrant.status, 400);

  const badRedirect = await tokenHandler(new Request("https://example.com/api/ff", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.2" },
    body: JSON.stringify({ grant_type: "authorization_code", code: "abc", redirect_uri: "https://evil.example/cb" }),
  }));
  assert.equal(badRedirect.status, 400);
  const body = await badRedirect.json();
  assert.equal(body.error, "invalid_redirect_uri");
});

await test("socket-server lbKey hashes user id deterministically to 12 hex chars", async () => {
  const pid = "0123456789abcdef01234567";
  const k1 = lbKey(pid);
  const k2 = lbKey(pid);
  assert.equal(k1, k2);
  assert.match(k1, /^[a-f0-9]{12}$/);
  assert.notEqual(k1, pid.slice(0, 12));
});

await test("social profile endpoint saves bio/goal and serves public profiles", async () => {
  const store = createStore({ SYNC_STORAGE: "memory" });
  const social = createSocial(store);
  const u1 = "aaaaaaaaaaaaaaaaaaaaaaaa";
  const u2 = "bbbbbbbbbbbbbbbbbbbbbbbb";
  const r1 = await social(u1, "me", { name: "Shashi", bio: "Preparing for JEE", goal: "JEE 2027", avatarColor: "#4F46E5", leaderboardOptIn: true, stats: { todayMin: 120, weekMin: 600, streak: 7, level: 5, trees: 20, days: "1".repeat(30) } });
  assert.equal(r1.status, 200);
  assert.equal(r1.body.bio, "Preparing for JEE");
  await social(u2, "me", { name: "Aarav", leaderboardOptIn: false });
  const viewByKey = await social(u2, "profile", { k: lbKey(u1) });
  assert.equal(viewByKey.status, 200);
  assert.equal(viewByKey.body.name, "Shashi");
  assert.equal(viewByKey.body.goal, "JEE 2027");
  const priv = await social(u1, "profile", { id: u2 });
  assert.equal(priv.status, 403);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
