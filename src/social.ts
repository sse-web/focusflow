import { AppState } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PROXY_URL, getAccessToken } from './auth';
import { mondayOf } from './plan';
import { doneIds, levelInfo, xpOf } from './progress';
import { buildCtx } from './progressStore';
import { daysString } from './socialCore';
import { dayMinutes, streakDays } from './stats';
import { useStore } from './store';
import { useTimer } from './timer';

/** Optional friends and group focus. Nothing is sent until the user joins and picks a display name. */
export interface Stats { weekMin: number; todayMin: number; streak: number; level: number; trees: number; days: string; at?: number; day?: string; week?: string }
export interface Friend { id: string; name: string; bio?: string; goal?: string; avatarColor?: string; stats: Stats | null }
export interface PublicProfile { id: string; name: string; bio: string; goal: string; avatarColor: string; stats: Stats | null; joinedAt: number | null; isMe: boolean; isFriend: boolean }
export interface Presence { status: 'focusing' | 'break' | 'online' | 'offline'; endAt: number | null }
export interface GroupView { code: string; name: string; minutes: number; startAt: number | null; host: boolean; members: { id: string; name: string; status: string; me: boolean }[] }

interface SocialState {
  joined: boolean; name: string; code: string; myId: string; groupCode: string | null;
  friends: Friend[]; incoming: { id: string; name: string }[]; group: GroupView | null;
  busy: boolean; error: string | null;
  optIn: boolean;                        // shown on the global leaderboard
  live: Record<string, Presence>;        // friends and group members, while connected
  board: number; focusing: string[]; since: Record<string, number>;     // bumped when the global board changes; public keys of people focusing now
}
export const useSocial = create<SocialState>()(
  persist(
    (): SocialState => ({ joined: false, name: '', code: '', myId: '', groupCode: null, friends: [], incoming: [], group: null, busy: false, error: null, optIn: false, live: {}, board: 0, focusing: [], since: {} }),
    { name: 'focusflow-social', version: 1, storage: createJSONStorage(() => AsyncStorage), partialize: (s) => ({ joined: s.joined, name: s.name, code: s.code, myId: s.myId, groupCode: s.groupCode, optIn: s.optIn }) }
  )
);
const set = useSocial.setState;

const groupListeners = new Set<() => void>();
/** Lets the live connection ask for the room to be read again at once. */
export const onGroupChanged = (fn: () => void) => { groupListeners.add(fn); return () => { groupListeners.delete(fn); }; };
export const groupChanged = () => groupListeners.forEach((fn) => fn());

const MESSAGES: Record<string, string> = {
  not_found: 'No one has that code.', own_code: 'That is your own code.', already_friends: 'You are already friends.', friend_limit: 'You have reached the friend limit.',
  target_busy: 'That person has too many requests right now.', name_required: 'Choose a name with at least 2 characters.', no_group: 'That group no longer exists.',
  already_started: 'That group has already started.', group_full: 'That group is full.', rate_limited: 'Too many requests. Wait a moment and try again.',
  unauthorized: 'Sign in again to continue.', sync_not_configured: 'The server has no database set up yet.', not_host: 'Only the host can start the group.', no_profile: 'Join first.',
};

class ApiError extends Error { constructor(public code: string, message: string) { super(message); } }

export async function post<T>(action: string, body: unknown = {}): Promise<T> {
  const token = await getAccessToken();
  if (!token) throw new ApiError('unauthorized', MESSAGES.unauthorized);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(`${PROXY_URL.replace(/\/+$/, '')}/social/${action}`, {
      method: 'POST', signal: ctl.signal, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const code = (j as { error?: string }).error ?? 'server'; throw new ApiError(code, MESSAGES[code] ?? 'The server had a problem. Try again later.'); }
    return j as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError('network', 'No connection. Try again.');
  } finally { clearTimeout(timer); }
}

/** The numbers shared with friends, worked out on this phone. */
export function myStats(): Stats {
  const c = buildCtx();
  const map = dayMinutes(c.sessions);
  const from = mondayOf(c.today);
  let weekMin = 0;
  map.forEach((m, d) => { if (d >= from && d <= c.today) weekMin += m; });
  const ids = doneIds(c);
  return {
    day: c.today, week: from,
    weekMin, todayMin: map.get(c.today) ?? 0, streak: streakDays(c.sessions, c.today),
    level: levelInfo(xpOf(c, ids.length)).level, trees: c.sessions.filter((s) => s.isPomodoro).length, days: daysString(map, c.today),
  };
}

const run = async (fn: () => Promise<unknown>): Promise<string | null> => {
  set({ busy: true, error: null });
  try { await fn(); return null; }
  catch (e) { const m = (e as Error).message; set({ error: m }); return m; }
  finally { set({ busy: false }); }
};

export const refresh = () => run(async () => {
  try {
    const r = await post<{ friends: Friend[]; incoming: { id: string; name: string }[]; me: { id: string; name: string; code: string; leaderboardOptIn?: boolean } }>('list');
    set({ friends: r.friends, incoming: r.incoming, name: r.me.name, code: r.me.code, myId: r.me.id, optIn: !!r.me.leaderboardOptIn });
  } catch (e) { if ((e as ApiError).code === 'no_profile') set({ joined: false, friends: [], incoming: [], group: null, groupCode: null }); else throw e; }
});

export const fetchUserProfile = (target: { id?: string; k?: string }) => post<PublicProfile>('profile', target);

export const updateSocialProfile = (patch: { name?: string; bio?: string; goal?: string; avatarColor?: string }) => run(async () => {
  const r = await post<{ name: string }>('me', { ...patch, stats: myStats() });
  if (r.name) set({ name: r.name });
});

export const joinSocial = (name: string, leaderboardOptIn = true) => run(async () => {
  const r = await post<{ id: string; code: string; name: string }>('me', { name, stats: myStats(), leaderboardOptIn });
  set({ optIn: leaderboardOptIn });
  set({ joined: true, name: r.name, code: r.code, myId: r.id });
  const l = await post<{ friends: Friend[]; incoming: { id: string; name: string }[] }>('list');
  set({ friends: l.friends, incoming: l.incoming });
});

export const setLeaderboardOptIn = (on: boolean) => run(async () => {
  await post('me', { stats: myStats(), leaderboardOptIn: on });
  set({ optIn: on, board: useSocial.getState().board + 1 });
});

export const publishStats = () => post('me', { stats: myStats() }).catch(() => {});

/** Returns what happened, for example 'requested' or 'friends', or an error message. */
export async function addFriend(code: string): Promise<{ ok: boolean; text: string }> {
  try {
    const r = await post<{ result: string; name: string }>('add', { code });
    await post<unknown>('list').then((l) => set({ friends: (l as { friends: Friend[] }).friends, incoming: (l as { incoming: { id: string; name: string }[] }).incoming }));
    return { ok: true, text: r.result === 'friends' ? `You and ${r.name} are now friends.` : `Request sent to ${r.name}.` };
  } catch (e) { return { ok: false, text: (e as Error).message }; }
}
export const respond = (id: string, accept: boolean) => run(async () => { await post('respond', { id, accept }); await refresh(); });
export const removeFriend = (id: string) => run(async () => { await post('remove', { id }); await refresh(); });
export const blockUser = (id: string) => run(async () => { await post('block', { id }); await refresh(); });
export const reportUser = (id: string) => run(async () => { await post('report', { id, reason: 'Reported from the app' }); await refresh(); });
export const leaveSocial = () => run(async () => {
  await post('delete');
  set({ joined: false, name: '', code: '', myId: '', friends: [], incoming: [], group: null, groupCode: null });
});

// ---------- group focus ----------
export const createGroup = (name: string, minutes: number) => run(async () => { const g = await post<GroupView>('group/create', { name, minutes }); set({ group: g, groupCode: g.code }); });
export const joinGroup = (code: string) => run(async () => { const g = await post<GroupView>('group/join', { code }); set({ group: g, groupCode: g.code }); });
export const startGroup = () => run(async () => { const g = useSocial.getState().group; if (g) set({ group: await post<GroupView>('group/start', { code: g.code }) }); });
export const leaveGroup = () => run(async () => {
  const g = useSocial.getState().group ?? (useSocial.getState().groupCode ? { code: useSocial.getState().groupCode } : null);
  set({ group: null, groupCode: null });
  if (g) await post('group/leave', { code: g.code }).catch(() => {});
});

/** Publishes stats, refreshes friends, and keeps the group room in step: when the host starts, every phone starts its own timer. */
export function startSocial(): () => void {
  let pubTimer: ReturnType<typeof setTimeout> | null = null;
  let startedFor = '';
  let inGroupSession = false;

  const publish = () => { if (useSocial.getState().joined) void publishStats(); };
  const schedule = () => { if (pubTimer) clearTimeout(pubTimer); pubTimer = setTimeout(publish, 4000); };

  const pollGroup = async () => {
    const code = useSocial.getState().groupCode;
    if (!code || AppState.currentState !== 'active') return;
    try {
      const g = await post<GroupView>('group/get', { code });
      set({ group: g });
      const key = g.code + ':' + g.startAt;
      if (g.startAt && Date.now() >= g.startAt && startedFor !== key) {
        startedFor = key;
        const tm = useTimer.getState();
        if (tm.running) return; // already in a session: don't interrupt it
        tm.setMode('focus'); tm.setDurations(g.minutes, undefined); void tm.start();
        inGroupSession = true;
        void post('group/status', { code: g.code, status: 'focusing' }).catch(() => {});
      }
    } catch (e) {
      const c = (e as ApiError).code;
      if (c === 'no_group' || c === 'not_member') set({ group: null, groupCode: null });
    }
  };

  const subs = [
    useStore.subscribe((s, p) => { if (s.sessions.length !== p.sessions.length) schedule(); }),
    useTimer.subscribe((s, p) => { // the group session finished: tell the room
      const code = useSocial.getState().groupCode;
      if (inGroupSession && code && !p.reflectId && s.reflectId) { inGroupSession = false; void post('group/status', { code, status: 'finished' }).catch(() => {}); }
    }),
  ];
  const app = AppState.addEventListener('change', (st) => { if (st === 'active' && useSocial.getState().joined) { publish(); void refresh(); } });
  const poll = setInterval(() => { void pollGroup(); }, 5000);
  // While the live connection is up it says when the room changes; the slow poll stays as the fallback.
  const nudge = onGroupChanged(() => { void pollGroup(); });
  const first = setTimeout(() => { if (useSocial.getState().joined) { publish(); void refresh(); } }, 4000);
  return () => { nudge(); subs.forEach((u) => u()); app.remove(); clearInterval(poll); clearTimeout(first); if (pubTimer) clearTimeout(pubTimer); };
}

