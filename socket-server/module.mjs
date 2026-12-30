// FocusFlow namespace for the shared sse-socket.io hub. The hub authenticates the socket before "connection".
// Live state only: nothing is stored. Stats and lists always come from the authenticated HTTP API.
import crypto from "node:crypto";

export const id = "focusflow";
export const namespace = "/focusflow";

const PID = /^[a-f0-9]{24}$/;
const CODE = /^[A-Z0-9]{6}$/;
const STATUSES = ["focusing", "break", "online"];
/** The public key shown on the leaderboard. The real id is never sent to strangers. */
export const lbKey = (pid) => crypto.createHash("sha256").update("lb:" + pid).digest("hex").slice(0, 12);

export function register(nsp) {
  const users = new Map(); // pid -> { sockets: Set, presence, friends: Set, pub: boolean }
  const groups = new Map(); // code -> Set of socket ids
  let lbTimer = null;
  let lbLast = 0;

  const view = (pid) => {
    const u = users.get(pid);
    return { id: pid, status: u?.presence.status ?? "offline", endAt: u?.presence.endAt ?? null };
  };

  // Presence goes only to people this user also lists as a friend, so knowing an id is not enough to watch someone.
  function tellFriends(pid) {
    const u = users.get(pid);
    if (!u) return;
    for (const fid of u.friends) {
      const f = users.get(fid);
      if (f && f.friends.has(pid)) nsp.to(`user:${fid}`).emit("ff:presence", view(pid));
    }
  }
  const tellGroup = (code, pid) => nsp.to(`group:${code}`).emit("ff:presence", view(pid));

  function boardChanged() {
    if (lbTimer) return;
    const wait = Math.max(0, 5000 - (Date.now() - lbLast)); // at most one broadcast every 5 seconds
    lbTimer = setTimeout(() => {
      lbTimer = null;
      lbLast = Date.now();
      const focusing = [];
      const since = {};
      for (const [pid, u] of users) {
        if (!u.pub || u.presence.status !== "focusing") continue;
        const k = lbKey(pid);
        focusing.push(k);
        if (u.since) since[k] = u.since;
        if (focusing.length >= 500) break;
      }
      nsp.to("leaderboard:global").emit("ff:leaderboard", { focusing, since });
    }, wait);
    lbTimer.unref?.();
  }

  function leaveGroup(socket) {
    const code = socket.data.group;
    if (!code) return;
    socket.data.group = null;
    socket.leave(`group:${code}`);
    const set = groups.get(code);
    set?.delete(socket.id);
    if (set && !set.size) groups.delete(code);
    nsp.to(`group:${code}`).emit("ff:group", { code });
  }

  function joinGroup(socket, code) {
    if (!CODE.test(String(code || ""))) return;
    if (socket.data.group === code) return;
    leaveGroup(socket);
    socket.data.group = code;
    socket.join(`group:${code}`);
    if (!groups.has(code)) groups.set(code, new Set());
    groups.get(code).add(socket.id);
    nsp.to(`group:${code}`).emit("ff:group", { code });
  }

  nsp.on("connection", (socket) => {
    const pid = String(socket.data.user?.id || "");
    if (!PID.test(pid)) return socket.disconnect(true);
    if (!users.has(pid)) users.set(pid, { sockets: new Set(), presence: { status: "online", endAt: null }, friends: new Set(), pub: false });
    const me = users.get(pid);
    clearTimeout(me.expiry);
    me.sockets.add(socket.id);
    socket.join(`user:${pid}`);

    let count = 0;
    let since = Date.now();
    const on = (event, fn) => socket.on(event, (data) => {
      if (Date.now() - since > 10000) { since = Date.now(); count = 0; }
      if (++count > 40) return; // a runaway client is ignored for a while
      try { fn(data && typeof data === "object" ? data : {}); } catch (e) { console.error("focusflow", event, e); }
    });

    on("ff:hello", ({ friendIds, groupCode }) => {
      me.friends = new Set((Array.isArray(friendIds) ? friendIds : []).filter((f) => PID.test(f) && f !== pid).slice(0, 50));
      for (const room of socket.rooms) if (room.startsWith("friends:")) socket.leave(room);
      for (const fid of me.friends) {
        socket.join(`friends:${fid}`);
        if (users.get(fid)?.friends.has(pid)) socket.emit("ff:presence", view(fid));
      }
      tellFriends(pid);
      if (groupCode) joinGroup(socket, groupCode); else leaveGroup(socket);
    });

    on("ff:presence", ({ status, endAt, since, public: pub }) => {
      if (!STATUSES.includes(status)) return;
      const end = Number(endAt);
      me.presence = { status, endAt: end > Date.now() && end < Date.now() + 13 * 3600_000 ? end : null };
      me.pub = pub === true;
      const from = Number(since);
      me.since = status === "focusing" && from > Date.now() - 13 * 3600_000 && from <= Date.now() ? from : null;
      tellFriends(pid);
      if (socket.data.group) tellGroup(socket.data.group, pid);
      boardChanged();
    });

    on("ff:leaderboard:join", () => { socket.join("leaderboard:global"); boardChanged(); });
    on("ff:leaderboard:leave", () => socket.leave("leaderboard:global"));
    on("ff:group:join", ({ code }) => { joinGroup(socket, code); if (socket.data.group) tellGroup(socket.data.group, pid); });
    on("ff:group:leave", () => leaveGroup(socket));
    on("ff:group:sync", () => { if (socket.data.group) nsp.to(`group:${socket.data.group}`).emit("ff:group", { code: socket.data.group }); });

    socket.on("disconnect", () => {
      const group = socket.data.group;
      leaveGroup(socket);
      me.sockets.delete(socket.id);
      if (me.sockets.size) return;
      const drop = () => {
        me.presence = { status: "offline", endAt: null };
        tellFriends(pid);
        if (group) tellGroup(group, pid);
        users.delete(pid);
        boardChanged();
      };
      // The app was closed mid-session: keep showing it until the session is due to end.
      const remaining = me.presence.status === "online" ? 0 : (me.presence.endAt ?? 0) - Date.now();
      if (remaining <= 0) return drop();
      me.expiry = setTimeout(drop, remaining);
      me.expiry.unref?.();
      if (group) tellGroup(group, pid);
    });
  });

  return {
    stats() {
      return { onlineUsers: users.size, activeGroups: groups.size, focusingNow: [...users.values()].filter((u) => u.presence.status === "focusing").length };
    },
  };
}
