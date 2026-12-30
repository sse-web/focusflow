// Social features: friend codes, friends' weekly stats, group focus rooms, and basic moderation (report, block, delete).
// Everything is opt-in: a user only exists here after they join and choose a display name.
// Documents (JSON in the key-value store):  u:{pid} user,  c:{code} friend code -> pid,  g:{code} group room,  r:{id} report.
import crypto from "node:crypto";

const pidOf = (uid) => crypto.createHash("sha256").update("pid:" + uid).digest("hex").slice(0, 24); // the SSE user id is never stored
const CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0, O, 1, I or L, which are easy to mix up
const genCode = (n) => Array.from(crypto.randomBytes(n), (b) => CHARS[b % CHARS.length]).join("");
const normCode = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const cleanName = (n) => String(n ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 20);
const cleanText = (n, max) => String(n ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, max);
const cleanColor = (c) => (typeof c === "string" && /^#[0-9A-Fa-f]{6}$/.test(c) ? c : "");
const num = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(v) || 0)));

const MAX_FRIENDS = 50, MAX_INCOMING = 50, MAX_GROUP = 12, FLAG_AT = 3, GROUP_TTL = 8 * 3600;
const ok = (body) => ({ status: 200, body });
const fail = (status, error) => ({ status, body: { error } });

const lbKey = (pid) => crypto.createHash("sha256").update("lb:" + pid).digest("hex").slice(0, 12); // same as socket-server/module.mjs
const LB_MAX = 500, DAY = 86400_000;
const isDay = (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
const nearToday = (d, back) => isDay(d) && Date.parse(d) > Date.now() - back * DAY && Date.parse(d) < Date.now() + 2 * DAY;

/** Sanity limits for the public board. The numbers come from phones, so this stops the obvious cheats, not all of them. */
export function clampStats(next, prev, now = Date.now()) {
  const day = nearToday(next?.day, 3) ? next.day : new Date(now).toISOString().slice(0, 10);
  const week = nearToday(next?.week, 10) ? next.week : day;
  let todayMin = num(next?.todayMin, 0, 1440);
  // Within one day, focus time can't grow faster than the clock.
  if (prev && prev.day === day) todayMin = Math.min(todayMin, prev.todayMin + Math.ceil((now - prev.at) / 60000) + 5);
  let weekMin = Math.max(todayMin, num(next?.weekMin, 0, 10080));
  if (prev && prev.week === week) weekMin = Math.min(weekMin, prev.weekMin + Math.ceil((now - prev.at) / 60000) + 5);
  let streak = num(next?.streak, 0, 3650);
  if (prev) streak = Math.min(streak, prev.streak + Math.floor((now - prev.at) / DAY) + 1);
  return { todayMin, weekMin, streak, level: num(next?.level, 1, 100), day, week, at: now };
}

export function rankBoard(entries, me, period, day, week) {
  const value = (e) => (period === "streak" ? (Date.parse(day) - Date.parse(e.day) <= DAY ? e.streak : 0)
    : period === "week" ? (e.week === week ? e.weekMin : 0) : (e.day === day ? e.todayMin : 0));
  const sorted = entries.map((e) => ({ ...e, value: value(e) })).filter((e) => e.value > 0)
    .sort((a, b) => b.value - a.value || a.at - b.at);
  const show = (e, i) => ({ rank: i + 1, k: lbKey(e.pid), name: e.name, value: e.value, streak: e.streak, level: e.level, me: e.pid === me });
  const mine = sorted.findIndex((e) => e.pid === me);
  return { top: sorted.slice(0, 50).map(show), me: mine >= 0 ? show(sorted[mine], mine) : null };
}

/** The sse-socket.io token: base64url(payload).base64url(hmac), exp in milliseconds. */
export function socketToken(pid, name, secret, now = Date.now()) {
  const data = Buffer.from(JSON.stringify({ sub: pid, name, exp: now + 3600_000 })).toString("base64url");
  return `${data}.${crypto.createHmac("sha256", secret).update(data).digest("base64url")}`;
}

/** Tells connected phones that something changed. Payloads carry no personal data: phones re-read it over HTTPS. */
async function notifyHub(room, event, payload = {}) {
  const base = process.env.SOCKET_HUB_URL, secret = process.env.INTERNAL_EMIT_SECRET;
  if (!base || !secret) return;
  try {
    await fetch(`${base.replace(/\/+$/, "")}/internal/emit`, {
      method: "POST", signal: AbortSignal.timeout(1500),
      headers: { "Content-Type": "application/json", "X-Internal-Secret": secret },
      body: JSON.stringify({ namespace: "/focusflow", room, event, payload }),
    });
  } catch { /* the hub being asleep must never fail the request */ }
}

function createSocial(store) {
  const getBoard = async () => { try { return JSON.parse((await store.kvGet("lb")) || "[]"); } catch { return []; } };
  async function setBoard(pid, entry) {
    let list = (await getBoard()).filter((e) => e.pid !== pid && e.at > Date.now() - 8 * DAY);
    if (entry) list.push({ pid, ...entry });
    list = list.sort((a, b) => b.at - a.at).slice(0, LB_MAX);
    await store.kvSet("lb", JSON.stringify(list));
    if (!(await store.kvGet("lbpush"))) { await store.kvSet("lbpush", "1", 5); await notifyHub("leaderboard:global", "ff:leaderboard"); }
  }
  async function publish(pid, me, raw) {
    if (!me.lb || me.flagged || !me.stats) return setBoard(pid, null);
    const prev = (await getBoard()).find((e) => e.pid === pid);
    return setBoard(pid, { name: me.name, ...clampStats({ ...me.stats, day: raw?.day, week: raw?.week }, prev) });
  }
  const getU = async (pid) => { const r = await store.kvGet("u:" + pid); return r ? JSON.parse(r) : null; };
  const putU = (pid, d) => store.kvSet("u:" + pid, JSON.stringify(d));
  const getG = async (code) => { const r = await store.kvGet("g:" + code); return r ? JSON.parse(r) : null; };
  const putG = (g) => store.kvSet("g:" + g.code, JSON.stringify(g), GROUP_TTL);
  const without = (a, x) => a.filter((y) => y !== x);

  const pub = (pid, d) => d.flagged ? { id: pid, name: "Unavailable", stats: null } : { id: pid, name: d.name, bio: d.bio || "", goal: d.goal || "", avatarColor: d.avatarColor || "", stats: d.stats ?? null };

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

  async function handle(pid, action, body) {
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
      if (body.bio !== undefined) me.bio = cleanText(body.bio, 140);
      if (body.goal !== undefined) me.goal = cleanText(body.goal, 40);
      if (body.avatarColor !== undefined) { const col = cleanColor(body.avatarColor); if (col) me.avatarColor = col; }
      const stats = cleanStats(body.stats);
      if (stats) me.stats = stats;
      // Only an explicit yes puts someone on the public board, so people who joined before it existed stay off.
      const changed = typeof body.leaderboardOptIn === "boolean" && body.leaderboardOptIn !== !!me.lb;
      if (changed) me.lb = body.leaderboardOptIn;
      await putU(pid, me);
      if (changed || (me.lb && stats)) await publish(pid, me, body.stats);
      if (stats) await notifyHub(`friends:${pid}`, "ff:social");
      return ok({ id: pid, code: me.code, name: me.name, bio: me.bio || "", goal: me.goal || "", avatarColor: me.avatarColor || "", leaderboardOptIn: !!me.lb });
    }

    const me = await getU(pid);
    if (!me) return fail(404, "no_profile");

    if (action === "socket-token") {
      const secret = process.env.SOCKET_AUTH_SECRET_FOCUSFLOW || process.env.SOCKET_AUTH_SECRET;
      if (!secret) return fail(503, "live_not_configured");
      return ok({ token: socketToken(pid, me.name, secret), id: pid, name: me.name });
    }

    if (action === "leaderboard") {
      const period = ["today", "week", "streak"].includes(body.period) ? body.period : "today";
      const day = nearToday(body.day, 3) ? body.day : new Date().toISOString().slice(0, 10);
      const week = nearToday(body.week, 10) ? body.week : day;
      let entries = (await getBoard()).filter((e) => !me.blocked.includes(e.pid));
      if (body.scope === "friends") {
        entries = [];
        for (const id of [pid, ...me.friends]) {
          const d = await getU(id);
          if (d?.stats && !d.flagged) entries.push({ pid: id, name: d.name, todayMin: d.stats.todayMin, weekMin: d.stats.weekMin, streak: d.stats.streak, level: d.stats.level, day, week, at: d.stats.at });
        }
        // Friends' numbers are as old as their last publish: don't count yesterday's as today's.
        entries = entries.map((e) => ({ ...e, todayMin: Date.now() - e.at < DAY ? e.todayMin : 0, weekMin: Date.now() - e.at < 7 * DAY ? e.weekMin : 0 }));
      }
      const todays = (await getBoard()).filter((e) => e.day === day);
      const everyone = { min: todays.reduce((a, e) => a + (e.todayMin || 0), 0), people: todays.filter((e) => e.todayMin > 0).length };
      return ok({ ...rankBoard(entries, pid, period, day, week), everyone, optIn: !!me.lb, updatedAt: Date.now() });
    }

    if (action === "report" && body.k) body.id = (await getBoard()).find((e) => lbKey(e.pid) === body.k)?.pid ?? "";

    if (action === "profile") {
      let tid = String(body.id || "");
      if (!tid && body.k) tid = (await getBoard()).find((e) => lbKey(e.pid) === body.k)?.pid ?? "";
      if (!tid) return fail(404, "not_found");
      const d = tid === pid ? me : await getU(tid);
      if (!d || d.flagged) return fail(404, "not_found");
      if (tid !== pid && (me.blocked.includes(tid) || d.blocked.includes(pid))) return fail(404, "not_found");
      const isFriend = me.friends.includes(tid);
      if (tid !== pid && !isFriend && !d.lb) return fail(403, "private_profile");
      return ok({ id: tid, name: d.name, bio: d.bio || "", goal: d.goal || "", avatarColor: d.avatarColor || "", stats: d.stats ?? null, joinedAt: d.createdAt ?? null, isMe: tid === pid, isFriend });
    }

    if (action === "list") {
      const friends = [];
      for (const id of me.friends.slice()) {
        const d = await getU(id);
        if (d) friends.push(pub(id, d)); else me.friends = without(me.friends, id);
      }
      await putU(pid, me);
      return ok({ me: { id: pid, name: me.name, code: me.code, bio: me.bio || "", goal: me.goal || "", avatarColor: me.avatarColor || "", leaderboardOptIn: !!me.lb }, friends, incoming: me.incoming.slice(0, MAX_INCOMING) });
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
        await notifyHub(`user:${target}`, "ff:social");
        return ok({ result: "friends", name: t.name });
      }
      if (me.friends.length >= MAX_FRIENDS) return fail(400, "friend_limit");
      if (!t.incoming.some((x) => x.id === pid)) {
        if (t.incoming.length >= MAX_INCOMING) return fail(400, "target_busy");
        t.incoming.push({ id: pid, name: me.name, at: Date.now() });
      }
      if (!me.outgoing.includes(target)) me.outgoing.push(target);
      await putU(pid, me); await putU(target, t);
      await notifyHub(`user:${target}`, "ff:social", { request: true });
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
      await notifyHub(`user:${id}`, "ff:social");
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
      if (!t.reporters.includes(pid)) { t.reporters.push(pid); if (t.reporters.length >= FLAG_AT) t.flagged = true; await putU(id, t); if (t.flagged) await setBoard(id, null); }
      const rid = Date.now() + "-" + genCode(4);
      await store.kvSet("r:" + rid, JSON.stringify({ about: id, aboutName: t.name, from: pid, reason: String(body.reason || "").slice(0, 200), at: Date.now() }), 90 * 86400);
      console.log("REPORT", rid, "about", id, t.name);
      return ok({ ok: true });
    }

    if (action === "delete") { // leave the social features and erase my profile
      for (const id of [...me.friends, ...me.outgoing, ...me.incoming.map((x) => x.id)]) await removeFriendship(pid, id);
      await setBoard(pid, null); await store.kvDel("c:" + me.code); await store.kvDel("u:" + pid);
      return ok({ ok: true });
    }

    // ---------- group focus rooms ----------
    if (action === "group/create") {
      const minutes = num(body.minutes, 5, 720);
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
  }

  return async function (pid, action, body) {
    const out = await handle(pid, action, body);
    if (out.status === 200 && action.startsWith("group/") && action !== "group/get") {
      const code = out.body.code || normCode(body?.code);
      if (code) await notifyHub(`group:${code}`, "ff:group", { code });
    }
    return out;
  };
}

export { createSocial };
