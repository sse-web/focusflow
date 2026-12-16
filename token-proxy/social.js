// Social features: friend codes, friends' weekly stats, group focus rooms, and basic moderation (report, block, delete).
// Everything is opt-in: a user only exists here after they join and choose a display name.
// Documents (JSON in the key-value store):  u:{pid} user,  c:{code} friend code -> pid,  g:{code} group room,  r:{id} report.
const crypto = require("crypto");

const pidOf = (uid) => crypto.createHash("sha256").update("pid:" + uid).digest("hex").slice(0, 24); // the SSE user id is never stored
const CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0, O, 1, I or L, which are easy to mix up
const genCode = (n) => Array.from(crypto.randomBytes(n), (b) => CHARS[b % CHARS.length]).join("");
const normCode = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const cleanName = (n) => String(n ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 20);
const num = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(v) || 0)));

const MAX_FRIENDS = 50, MAX_INCOMING = 50, MAX_GROUP = 12, FLAG_AT = 3, GROUP_TTL = 8 * 3600;
const ok = (body) => ({ status: 200, body });
const fail = (status, error) => ({ status, body: { error } });

function createSocial(store) {
  const getU = async (pid) => { const r = await store.kvGet("u:" + pid); return r ? JSON.parse(r) : null; };
  const putU = (pid, d) => store.kvSet("u:" + pid, JSON.stringify(d));
  const getG = async (code) => { const r = await store.kvGet("g:" + code); return r ? JSON.parse(r) : null; };
  const putG = (g) => store.kvSet("g:" + g.code, JSON.stringify(g), GROUP_TTL);
  const without = (a, x) => a.filter((y) => y !== x);

  const pub = (pid, d) => d.flagged ? { id: pid, name: "Unavailable", stats: null } : { id: pid, name: d.name, stats: d.stats ?? null };

  function cleanStats(s) {
    if (!s || typeof s !== "object") return null;
    return {
      weekMin: num(s.weekMin, 0, 100000), todayMin: num(s.todayMin, 0, 1440), streak: num(s.streak, 0, 3650),
      level: num(s.level, 1, 100), trees: num(s.trees, 0, 100000),
      days: typeof s.days === "string" && /^[01]{30}$/.test(s.days) ? s.days : "0".repeat(30), at: Date.now(),
    };
  }

  async function groupView(g, pid) {
    return { code: g.code, name: g.name, minutes: g.minutes, startAt: g.startAt, host: g.host === pid,
      members: Object.entries(g.members).map(([id, m]) => ({ id, name: m.name, status: m.status, me: id === pid })) };
  }

  async function removeFriendship(a, b) {
    const [da, db] = [await getU(a), await getU(b)];
    if (da) { da.friends = without(da.friends, b); da.outgoing = without(da.outgoing, b); da.incoming = da.incoming.filter((x) => x.id !== b); await putU(a, da); }
    if (db) { db.friends = without(db.friends, a); db.outgoing = without(db.outgoing, a); db.incoming = db.incoming.filter((x) => x.id !== a); await putU(b, db); }
  }

  return async function handle(pid, action, body) {
    body = body && typeof body === "object" ? body : {};

    if (action === "me") { // create or update my profile and publish my stats
      let me = await getU(pid);
      const name = body.name !== undefined ? cleanName(body.name) : null;
      if (!me) {
        if (!name || name.length < 2) return fail(400, "name_required");
        let code = genCode(8);
        for (let i = 0; i < 5 && (await store.kvGet("c:" + code)); i++) code = genCode(8);
        me = { name, code, stats: null, friends: [], incoming: [], outgoing: [], blocked: [], reporters: [], flagged: false, createdAt: Date.now() };
        await store.kvSet("c:" + code, pid);
      } else if (name) {
        if (name.length < 2) return fail(400, "name_required");
        me.name = name;
      }
      const stats = cleanStats(body.stats);
      if (stats) me.stats = stats;
      await putU(pid, me);
      return ok({ id: pid, code: me.code, name: me.name });
    }

    const me = await getU(pid);
    if (!me) return fail(404, "no_profile");

    if (action === "list") {
      const friends = [];
      for (const id of me.friends.slice()) {
        const d = await getU(id);
        if (d) friends.push(pub(id, d)); else me.friends = without(me.friends, id);
      }
      await putU(pid, me);
      return ok({ me: { id: pid, name: me.name, code: me.code }, friends, incoming: me.incoming.slice(0, MAX_INCOMING) });
    }

    if (action === "add") {
      const code = normCode(body.code);
      const target = code.length === 8 ? await store.kvGet("c:" + code) : null;
      if (!target) return fail(404, "not_found");
      if (target === pid) return fail(400, "own_code");
      const t = await getU(target);
      if (!t || t.flagged || t.blocked.includes(pid)) return fail(404, "not_found"); // a blocked user can't tell
      if (me.friends.includes(target)) return fail(409, "already_friends");
      me.blocked = without(me.blocked, target);
      if (me.incoming.some((x) => x.id === target)) { // they already asked me: becoming friends
        me.incoming = me.incoming.filter((x) => x.id !== target); me.friends.push(target);
        t.outgoing = without(t.outgoing, pid); t.friends.push(pid);
        await putU(pid, me); await putU(target, t);
        return ok({ result: "friends", name: t.name });
      }
      if (me.friends.length >= MAX_FRIENDS) return fail(400, "friend_limit");
      if (!t.incoming.some((x) => x.id === pid)) {
        if (t.incoming.length >= MAX_INCOMING) return fail(400, "target_busy");
        t.incoming.push({ id: pid, name: me.name, at: Date.now() });
      }
      if (!me.outgoing.includes(target)) me.outgoing.push(target);
      await putU(pid, me); await putU(target, t);
      return ok({ result: "requested", name: t.name });
    }

    if (action === "respond") {
      const id = String(body.id || "");
      if (!me.incoming.some((x) => x.id === id)) return fail(404, "no_request");
      me.incoming = me.incoming.filter((x) => x.id !== id);
      const t = await getU(id);
      if (body.accept && t && me.friends.length < MAX_FRIENDS && t.friends.length < MAX_FRIENDS) {
        me.friends.push(id); t.friends.push(pid); t.outgoing = without(t.outgoing, pid); await putU(id, t);
      } else if (t) { t.outgoing = without(t.outgoing, pid); await putU(id, t); }
      await putU(pid, me);
      return ok({ ok: true });
    }

    if (action === "remove") { await removeFriendship(pid, String(body.id || "")); return ok({ ok: true }); }

    if (action === "block") {
      const id = String(body.id || "");
      if (id === pid) return fail(400, "invalid");
      await removeFriendship(pid, id);
      const m = (await getU(pid)) ?? me;
      if (!m.blocked.includes(id)) m.blocked.push(id);
      m.blocked = m.blocked.slice(-200);
      await putU(pid, m);
      return ok({ ok: true });
    }

    if (action === "report") {
      const id = String(body.id || "");
      const t = id !== pid ? await getU(id) : null;
      if (!t) return fail(404, "not_found");
      if (!t.reporters.includes(pid)) { t.reporters.push(pid); if (t.reporters.length >= FLAG_AT) t.flagged = true; await putU(id, t); }
      const rid = Date.now() + "-" + genCode(4);
      await store.kvSet("r:" + rid, JSON.stringify({ about: id, aboutName: t.name, from: pid, reason: String(body.reason || "").slice(0, 200), at: Date.now() }), 90 * 86400);
      console.log("REPORT", rid, "about", id, t.name);
      return ok({ ok: true });
    }

    if (action === "delete") { // leave the social features and erase my profile
      for (const id of [...me.friends, ...me.outgoing, ...me.incoming.map((x) => x.id)]) await removeFriendship(pid, id);
      await store.kvDel("c:" + me.code); await store.kvDel("u:" + pid);
      return ok({ ok: true });
    }

    // ---------- group focus rooms ----------
    if (action === "group/create") {
      const minutes = num(body.minutes, 5, 180);
      let code = genCode(6);
      for (let i = 0; i < 5 && (await getG(code)); i++) code = genCode(6);
      const g = { code, name: cleanName(body.name) || me.name + "'s room", minutes, host: pid, startAt: null, createdAt: Date.now(), members: { [pid]: { name: me.name, status: "waiting" } } };
      await putG(g);
      return ok(await groupView(g, pid));
    }
    const g = await getG(normCode(body.code));
    if (action.startsWith("group/") && !g) return fail(404, "no_group");

    if (action === "group/join") {
      if (!g.members[pid]) {
        if (g.startAt) return fail(409, "already_started");
        if (Object.keys(g.members).length >= MAX_GROUP) return fail(400, "group_full");
        g.members[pid] = { name: me.name, status: "waiting" };
        await putG(g);
      }
      return ok(await groupView(g, pid));
    }
    if (action.startsWith("group/") && !g.members[pid]) return fail(403, "not_member");
    if (action === "group/get") return ok(await groupView(g, pid));
    if (action === "group/start") {
      if (g.host !== pid) return fail(403, "not_host");
      if (!g.startAt) { g.startAt = Date.now() + 10000; await putG(g); }
      return ok(await groupView(g, pid));
    }
    if (action === "group/status") {
      if (["waiting", "focusing", "finished"].includes(body.status)) { g.members[pid].status = body.status; await putG(g); }
      return ok(await groupView(g, pid));
    }
    if (action === "group/leave") {
      delete g.members[pid];
      const rest = Object.keys(g.members);
      if (!rest.length) await store.kvDel("g:" + g.code);
      else { if (g.host === pid) g.host = rest[0]; await putG(g); }
      return ok({ ok: true });
    }
    return fail(404, "unknown_action");
  };
}

module.exports = { createSocial };
