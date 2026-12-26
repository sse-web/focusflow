// Storage for sync data. "memory" is for testing; "upstash" keeps data in an Upstash Redis database (free tier works).
// Each user has one Redis hash: field = record key, value = JSON {v, u, r}  (value, updated-at, server revision).
import crypto from "node:crypto";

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
    async kvIncr(k, ttl) {
      const e = kv.get(k);
      if (e && (!e.exp || e.exp > Date.now())) { e.v = String(Number(e.v) + 1); return Number(e.v); }
      kv.set(k, { v: "1", exp: Date.now() + ttl * 1000 }); return 1;
    },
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
    async kvIncr(k, ttl) {
      const r = await fetch(url + "/pipeline", { method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }, body: JSON.stringify([["INCR", "ffs:" + k], ["EXPIRE", "ffs:" + k, ttl, "NX"]]) });
      const j = await r.json();
      if (!r.ok || !Array.isArray(j) || j[0].error) throw new Error("storage_error");
      return Number(j[0].result);
    },
  };
}


// MongoDB (Atlas free tier works). Collections: ff_records (sync records), ff_counters (revision per user),
// ff_kv (small documents, rate limits and sign-in cache; a TTL index removes expired ones).
const docOf = (r) => (r && typeof r === "object" && "value" in r && "ok" in r ? r.value : r); // driver v5 wraps the result, v6 does not

function mongoStore(getDb) {
  let ready;
  const db = async () => {
    const d = await getDb();
    ready ??= Promise.all([
      d.collection("ff_records").createIndex({ u: 1 }),
      d.collection("ff_kv").createIndex({ exp: 1 }, { expireAfterSeconds: 0 }),
    ]).catch(() => { ready = undefined; });
    await ready;
    return d;
  };
  const col = async (name) => (await db()).collection(name);
  const id = (u, k) => u + "|" + k;

  return {
    kind: "mongodb",
    async getMany(uid, keys) {
      if (!keys.length) return [];
      const u = keyOf(uid);
      const docs = await (await col("ff_records")).find({ _id: { $in: keys.map((k) => id(u, k)) } }).toArray();
      const m = new Map(docs.map((d) => [d.k, d.d]));
      return keys.map((k) => m.get(k) ?? null);
    },
    async setMany(uid, entries) {
      if (!entries.length) return;
      const u = keyOf(uid);
      await (await col("ff_records")).bulkWrite(
        entries.map(([k, v]) => ({ replaceOne: { filter: { _id: id(u, k) }, replacement: { u, k, d: v }, upsert: true } })),
        { ordered: false }
      );
    },
    async incr(uid, n) {
      const r = await (await col("ff_counters")).findOneAndUpdate({ _id: keyOf(uid) }, { $inc: { rev: n } }, { upsert: true, returnDocument: "after" });
      return docOf(r).rev;
    },
    async getRev(uid) { return (await (await col("ff_counters")).findOne({ _id: keyOf(uid) }))?.rev ?? 0; },
    async all(uid) { return (await (await col("ff_records")).find({ u: keyOf(uid) }).toArray()).map((d) => [d.k, d.d]); },
    async count(uid) { return (await col("ff_records")).countDocuments({ u: keyOf(uid) }); },
    async clear(uid) {
      const u = keyOf(uid);
      await (await col("ff_records")).deleteMany({ u });
      await (await col("ff_counters")).deleteOne({ _id: u });
    },
    async kvGet(k) {
      const d = await (await col("ff_kv")).findOne({ _id: k });
      if (!d || (d.exp && d.exp < new Date())) return null; // the TTL cleanup only runs about once a minute
      return d.v;
    },
    async kvSet(k, v, ttl) {
      await (await col("ff_kv")).replaceOne({ _id: k }, { v, ...(ttl ? { exp: new Date(Date.now() + ttl * 1000) } : {}) }, { upsert: true });
    },
    async kvDel(k) { await (await col("ff_kv")).deleteOne({ _id: k }); },
    async kvIncr(k, ttl) {
      const c = await col("ff_kv");
      await c.deleteOne({ _id: k, exp: { $lt: new Date() } }); // an expired counter starts again
      for (let attempt = 0; ; attempt++) {
        try {
          const r = await c.findOneAndUpdate({ _id: k }, { $inc: { n: 1 }, $setOnInsert: { exp: new Date(Date.now() + ttl * 1000) } }, { upsert: true, returnDocument: "after" });
          return docOf(r).n;
        } catch (e) { if (attempt >= 2 || e?.code !== 11000) throw e; } // two requests created it at the same moment: try again
      }
    },
  };
}

/** One connection per server instance, reused between requests. A failed connection is not remembered. */
function connectMongo(env) {
  globalThis.__ffMongo ??= import("mongodb")
    .then(({ MongoClient }) => new MongoClient(env.MONGODB_URI, { maxPoolSize: 5, serverSelectionTimeoutMS: 8000 }).connect())
    .then((client) => client.db(env.MONGODB_DB || "focusflow"))
    .catch((e) => { globalThis.__ffMongo = undefined; throw e; });
  return globalThis.__ffMongo;
}

function createStore(env) {
  if (env.MONGODB_URI) return mongoStore(() => connectMongo(env));
  // Vercel's Upstash integration names the variables KV_REST_API_URL and KV_REST_API_TOKEN; both spellings work.
  const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL, token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
  if (url && token) return upstashStore(url, token);
  if (env.SYNC_STORAGE === "memory") return memoryStore();
  return null; // sync disabled: the proxy still works for sign-in
}

export { createStore, mongoStore };
