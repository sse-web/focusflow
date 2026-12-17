// Storage for sync data. "memory" is for testing; "upstash" keeps data in an Upstash Redis database (free tier works).
// Each user has one Redis hash: field = record key, value = JSON {v, u, r}  (value, updated-at, server revision).
const crypto = require("crypto");

const keyOf = (uid) => "ff:" + crypto.createHash("sha256").update(String(uid)).digest("hex"); // the raw user id is never stored

function memoryStore() {
  const users = new Map();
  const u = (uid) => { const k = keyOf(uid); if (!users.has(k)) users.set(k, { rev: 0, map: new Map() }); return users.get(k); };
  return {
    kind: "memory",
    async getMany(uid, keys) { const m = u(uid).map; return keys.map((k) => m.get(k) ?? null); },
    async setMany(uid, entries) { const m = u(uid).map; for (const [k, v] of entries) m.set(k, v); },
    async incr(uid, n) { const x = u(uid); x.rev += n; return x.rev; },
    async getRev(uid) { return u(uid).rev; },
    async all(uid) { return [...u(uid).map.entries()]; },
    async count(uid) { return u(uid).map.size; },
    async clear(uid) { users.delete(keyOf(uid)); },
    ...memoryKv(),
  };
}

// Small key-value documents (used by the social features). Values are JSON strings; ttl is in seconds.
function memoryKv() {
  const kv = new Map();
  return {
    async kvGet(k) { const e = kv.get(k); if (!e) return null; if (e.exp && e.exp < Date.now()) { kv.delete(k); return null; } return e.v; },
    async kvSet(k, v, ttl) { kv.set(k, { v, exp: ttl ? Date.now() + ttl * 1000 : 0 }); },
    async kvDel(k) { kv.delete(k); },
  };
}

function upstashStore(url, token) {
  const run = async (cmd) => {
    const r = await fetch(url, { method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }, body: JSON.stringify(cmd) });
    const j = await r.json();
    if (!r.ok || j.error) throw new Error("storage_error");
    return j.result;
  };
  return {
    kind: "upstash",
    async getMany(uid, keys) { if (!keys.length) return []; return (await run(["HMGET", keyOf(uid), ...keys])).map((x) => x ?? null); },
    async setMany(uid, entries) { if (!entries.length) return; await run(["HSET", keyOf(uid), ...entries.flat()]); },
    async incr(uid, n) { return Number(await run(["INCRBY", keyOf(uid) + ":rev", n])); },
    async getRev(uid) { return Number((await run(["GET", keyOf(uid) + ":rev"])) ?? 0); },
    async all(uid) {
      const r = await run(["HGETALL", keyOf(uid)]);
      if (Array.isArray(r)) { const out = []; for (let i = 0; i < r.length; i += 2) out.push([r[i], r[i + 1]]); return out; }
      return Object.entries(r || {});
    },
    async count(uid) { return Number(await run(["HLEN", keyOf(uid)])); },
    async clear(uid) { await run(["DEL", keyOf(uid), keyOf(uid) + ":rev"]); },
    async kvGet(k) { return (await run(["GET", "ffs:" + k])) ?? null; },
    async kvSet(k, v, ttl) { await run(ttl ? ["SET", "ffs:" + k, v, "EX", ttl] : ["SET", "ffs:" + k, v]); },
    async kvDel(k) { await run(["DEL", "ffs:" + k]); },
  };
}

function createStore(env) {
  if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) return upstashStore(env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN);
  if (env.SYNC_STORAGE === "memory") return memoryStore();
  return null; // sync disabled: the proxy still works for sign-in
}

module.exports = { createStore };
