// Sync logic: merge records "newest edit wins", per record.
// A record is {k, v, u}: key, value (null = deleted), updated-at (client clock, ms).
const KEY_RE = /^[tsgeopchnrk]:[^\s]{1,120}$/;
const MAX_RECORDS_PER_REQUEST = 2000;
const MAX_VALUE_CHARS = 30000;
const MAX_KEYS_PER_USER = 20000;

function validate(body) {
  if (!body || typeof body !== "object") return "invalid_request";
  if (body.since !== undefined && !Number.isFinite(body.since)) return "invalid_since";
  const recs = body.records ?? [];
  if (!Array.isArray(recs) || recs.length > MAX_RECORDS_PER_REQUEST) return "too_many_records";
  for (const r of recs) {
    if (!r || typeof r.k !== "string" || !KEY_RE.test(r.k)) return "invalid_key";
    if (!Number.isFinite(r.u) || r.u <= 0) return "invalid_time";
    if (r.v !== null && typeof r.v !== "object" && typeof r.v !== "number") return "invalid_value";
    if (JSON.stringify(r.v).length > MAX_VALUE_CHARS) return "value_too_large";
  }
  return null;
}

async function sync(store, uid, body) {
  const err = validate(body);
  if (err) return { status: 400, body: { error: err } };
  const since = body.since ?? 0;
  const incoming = new Map();
  for (const r of body.records ?? []) { // if a key appears twice, keep the newest
    const prev = incoming.get(r.k);
    if (!prev || r.u > prev.u) incoming.set(r.k, r);
  }

  const keys = [...incoming.keys()];
  const existing = (await store.getMany(uid, keys)).map((x) => (x ? JSON.parse(x) : null));
  const existingByKey = new Map(keys.map((k, i) => [k, existing[i]]));
  const accepted = [];
  const rejected = [];
  for (const k of keys) {
    const r = incoming.get(k), cur = existingByKey.get(k);
    if (!cur || r.u > cur.u) accepted.push(r); else if (cur.u > r.u) rejected.push([k, cur]);
  }

  if (accepted.length) {
    const newKeys = accepted.filter((r) => !existingByKey.get(r.k)).length;
    if ((await store.count(uid)) + newKeys > MAX_KEYS_PER_USER) return { status: 413, body: { error: "storage_full" } };
    const top = await store.incr(uid, accepted.length);
    const first = top - accepted.length + 1;
    await store.setMany(uid, accepted.map((r, i) => [r.k, JSON.stringify({ v: r.v, u: r.u, r: first + i })]));
  }

  const acceptedKeys = new Set(accepted.map((r) => r.k));
  const out = new Map();
  for (const [k, raw] of await store.all(uid)) {
    const rec = JSON.parse(raw);
    if (rec.r > since && !acceptedKeys.has(k)) out.set(k, { k, v: rec.v, u: rec.u });
  }
  for (const [k, cur] of rejected) out.set(k, { k, v: cur.v, u: cur.u }); // the server has a newer version: send it back
  return { status: 200, body: { rev: await store.getRev(uid), records: [...out.values()] } };
}

export { sync };
