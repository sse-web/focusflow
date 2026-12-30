import { AppState } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PROXY_URL, authConfigured, getAccessToken, useAuth } from './auth';
import { useSettings } from './settings';
import { useStore } from './store';
import { useStudy } from './study';
import { TOMB, accepts, adopt, canon, detect, dirtyKeys, type Rec, type SyncState } from './syncCore';
import type { Session, Tag, Task } from './types';
import type { Exam } from './plan';
import { useExtras, type Habit, type Note, type PaletteName } from './extras/store';
import type { Chapter } from './extras/logic';
import { usePluginOptionsStore } from './plugins/optionsStore';
import type { PluginId } from './plugins/engine';

/**
 * Optional cloud backup and sync. Tasks, notes, flashcards, sessions, subjects, exams, weekly goals and preferences are
 * merged with a copy on the server, one record at a time, newest edit wins. Shield rules, app lists and block logs stay on the phone.
 */
interface SyncStore extends SyncState {
  enabled: boolean;
  userOff: boolean; // the user turned sync off (or deleted the cloud copy), so signing in must not turn it back on
  accountEmail: string | null;
  lastRev: number;
  lastSyncAt: number | null;
  status: 'idle' | 'syncing' | 'error';
  error: string | null;
  reset: () => void;
}

const EMPTY = { hashes: {}, stamps: {}, pushed: {}, lastRev: 0, lastSyncAt: null, accountEmail: null };

export const useSync = create<SyncStore>()(
  persist(
    (set) => ({ enabled: false, userOff: false, status: 'idle', error: null, ...EMPTY, reset: () => set({ ...EMPTY, status: 'idle', error: null }) }),
    {
      name: 'focusflow-sync', version: 1, storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ enabled: s.enabled, userOff: s.userOff, accountEmail: s.accountEmail, lastRev: s.lastRev, lastSyncAt: s.lastSyncAt, hashes: s.hashes, stamps: s.stamps, pushed: s.pushed }),
    }
  )
);

// Preferences that make sense on every phone. Not synced: onboarding, Do Not Disturb (needs a permission on each phone).
const PREF_KEYS = ['goalMinutes', 'lang', 'themeMode', 'sound', 'vibrate', 'presets', 'reportOn', 'reminderOn', 'reminderH', 'reminderM', 'saverOn', 'ambient'] as const;
const enc = (s: string) => encodeURIComponent(s);
const base = () => PROXY_URL.replace(/\/+$/, '') + '/sync';

/** Every record on this phone, as key -> canonical JSON. */
function collect(): Record<string, string> {
  const out: Record<string, string> = {};
  const put = (k: string, v: unknown) => { if (k.length <= 120) out[k] = canon(v); };
  const s = useStore.getState();
  s.tasks.forEach((x) => put('t:' + x.id, x));
  s.sessions.forEach((x) => put('s:' + x.id, x));
  s.tags.forEach((x) => put('g:' + enc(x.name), x));
  const study = useStudy.getState();
  study.exams.forEach((x) => put('e:' + x.id, x));
  Object.entries(study.goals).forEach(([subject, min]) => put('o:' + enc(subject), min));
  const prefs = useSettings.getState();
  const p: Record<string, unknown> = {};
  PREF_KEYS.forEach((k) => { p[k] = prefs[k]; });
  put('p:settings', p);
  const ex = useExtras.getState();
  ex.chapters.forEach((x) => put('c:' + x.id, x));
  ex.habits.forEach((x) => put('h:' + x.id, x));
  ex.notes.forEach((x) => put('n:' + x.id, x));
  ex.parked.forEach((x) => put('r:' + x.id, x));
  put('p:extras', { modes: ex.modes, palette: ex.palette, chime: ex.chime, grayscale: ex.grayscale });
  Object.entries(usePluginOptionsStore.getState().values).forEach(([pid, vals]) => {
    if (vals && Object.keys(vals).length) put('k:' + enc(pid), vals);
  });
  return out;
}

let applying = false;

/** Writes accepted remote records into the app's stores. */
function apply(recs: Rec[]) {
  if (!recs.length) return;
  applying = true;
  try {
    const of = (c: string) => recs.filter((r) => r.k[0] === c);
    const upsert = <T,>(list: T[], idOf: (x: T) => string, rs: Rec[], keyOf: (r: Rec) => string): T[] => {
      const dead = new Set(rs.filter((r) => r.v === null).map(keyOf));
      const live = new Map(rs.filter((r) => r.v !== null).map((r) => [keyOf(r), r.v as T]));
      const kept = list.filter((x) => !dead.has(idOf(x))).map((x) => live.get(idOf(x)) ?? x);
      const have = new Set(kept.map(idOf));
      live.forEach((v, id) => { if (!have.has(id)) kept.push(v); });
      return kept;
    };
    const id = (r: Rec) => r.k.slice(2);
    const name = (r: Rec) => decodeURIComponent(r.k.slice(2));

    const tasks = of('t'), sessions = of('s'), tags = of('g');
    if (tasks.length || sessions.length || tags.length) {
      useStore.setState((st) => ({
        tasks: tasks.length ? upsert<Task>(st.tasks, (x) => x.id, tasks, id).sort((a, b) => a.order - b.order) : st.tasks,
        sessions: sessions.length ? upsert<Session>(st.sessions, (x) => x.id, sessions, id).sort((a, b) => a.startedAt - b.startedAt) : st.sessions,
        tags: tags.length ? upsert<Tag>(st.tags, (x) => x.name, tags, name) : st.tags,
        activeTaskId: tasks.some((r) => r.v === null && id(r) === st.activeTaskId) ? null : st.activeTaskId,
      }));
    }
    const exams = of('e'), goals = of('o');
    if (exams.length || goals.length) {
      useStudy.setState((st) => {
        const g = { ...st.goals };
        goals.forEach((r) => { if (r.v === null) delete g[name(r)]; else g[name(r)] = Number(r.v); });
        return { exams: exams.length ? upsert<Exam>(st.exams, (x) => x.id, exams, id) : st.exams, goals: g };
      });
    }
    const pref = of('p').find((r) => r.k === 'p:settings');
    if (pref && pref.v && typeof pref.v === 'object') {
      const patch: Record<string, unknown> = {};
      PREF_KEYS.forEach((k) => { if (k in (pref.v as object)) patch[k] = (pref.v as Record<string, unknown>)[k]; });
      useSettings.setState(patch as Partial<ReturnType<typeof useSettings.getState>>);
    }
    const chapters = of('c'), habits = of('h'), notes = of('n'), parked = of('r');
    const exPref = of('p').find((r) => r.k === 'p:extras');
    if (chapters.length || habits.length || notes.length || parked.length || (exPref && exPref.v && typeof exPref.v === 'object')) {
      useExtras.setState((st) => {
        const v = (exPref?.v && typeof exPref.v === 'object' ? exPref.v : {}) as Record<string, unknown>;
        return {
          chapters: chapters.length ? upsert<Chapter>(st.chapters, (x) => x.id, chapters, id) : st.chapters,
          habits: habits.length ? upsert<Habit>(st.habits, (x) => x.id, habits, id) : st.habits,
          notes: notes.length ? upsert<Note>(st.notes, (x) => x.id, notes, id) : st.notes,
          parked: parked.length ? upsert<{ id: string; text: string; at: number }>(st.parked, (x) => x.id, parked, id) : st.parked,
          ...(v.modes && typeof v.modes === 'object' ? { modes: { ...st.modes, ...(v.modes as typeof st.modes) } } : {}),
          ...(typeof v.palette === 'string' ? { palette: v.palette as PaletteName } : {}),
          ...(typeof v.chime === 'boolean' ? { chime: v.chime } : {}),
          ...(typeof v.grayscale === 'boolean' ? { grayscale: v.grayscale } : {}),
        };
      });
    }
    const opts = of('k');
    if (opts.length) {
      usePluginOptionsStore.setState((st) => {
        const values = { ...st.values };
        opts.forEach((r) => {
          const pid = name(r) as PluginId;
          if (r.v === null) delete values[pid];
          else if (typeof r.v === 'object') values[pid] = r.v as Record<string, unknown>;
        });
        return { values };
      });
    }
  } finally { applying = false; }
}

async function call(token: string, method: 'POST' | 'DELETE', body?: unknown) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 25000);
  try {
    const r = await fetch(base(), {
      method, signal: ctl.signal,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (r.status === 401) throw new Error('Sign in again to sync.');
    if (r.status === 501) throw new Error('The sync server has no database set up yet.');
    if (r.status === 413) throw new Error('Cloud storage is full.');
    if (!r.ok) throw new Error('The sync server had a problem. Try again later.');
    return (await r.json()) as { rev?: number; records?: Rec[] };
  } finally { clearTimeout(timer); }
}

/** Stamps edits made on this phone with the time they happened. */
function track() {
  const s = useSync.getState();
  if (!s.enabled) return;
  const next = detect(collect(), s, Date.now());
  useSync.setState({ hashes: next.hashes, stamps: next.stamps });
}

let running = false;

/** One round: send what changed here, receive what changed elsewhere. */
async function round(token: string, first: boolean) {
  const cur = collect();
  const s0 = useSync.getState();
  const st: SyncState = detect(cur, s0, Date.now());
  let since = s0.lastRev;
  const out: Rec[] = first ? [] : dirtyKeys(st).map((k) => ({ k, v: cur[k] === undefined ? null : JSON.parse(cur[k]), u: st.stamps[k] })).filter((r) => r.k.length <= 120);

  for (let i = 0; i === 0 || i < out.length; i += 1500) {
    const chunk = out.slice(i, i + 1500);
    const res = await call(token, 'POST', { since, records: chunk });
    chunk.forEach((r) => { st.pushed[r.k] = Math.max(st.pushed[r.k] ?? 0, r.u); });
    const take = (res.records ?? []).filter((r) => accepts(r, st, first));
    apply(take);                       // these three steps run together, so nothing is mistaken for a local edit
    const now = collect();
    take.forEach((r) => adopt(st, r, r.v === null ? undefined : now[r.k]));
    since = res.rev ?? since;
  }
  useSync.setState({ hashes: st.hashes, stamps: st.stamps, pushed: st.pushed, lastRev: since });
}

export async function syncNow(): Promise<void> {
  const s = useSync.getState();
  const auth = useAuth.getState().profile;
  if (!s.enabled || !authConfigured || running || !auth) return;
  running = true;
  useSync.setState({ status: 'syncing', error: null });
  try {
    const token = await getAccessToken();
    if (!token) throw new Error('Sign in again to sync.');
    const email = auth.email || '';
    if (s.accountEmail && email && s.accountEmail !== email) {
      useSync.getState().reset();
      useSync.setState({ enabled: false, userOff: true, status: 'error', error: 'This phone was synced with a different account. Turn sync on again to merge its data into this account.' });
      return;
    }
    const first = s.lastRev === 0 && Object.keys(s.pushed).length === 0;
    if (first) await round(token, true);   // first time on this phone: take the cloud copy first
    await round(token, false);
    useSync.setState({ status: 'idle', lastSyncAt: Date.now(), accountEmail: email || s.accountEmail });
    track();
  } catch (e) {
    const m = (e as Error).message;
    useSync.setState({ status: 'error', error: m.includes('aborted') || m.includes('Network') ? 'No connection. It will try again.' : m });
  } finally { running = false; }
}

export function enableSync() { useSync.setState({ enabled: true, userOff: false, error: null }); void syncNow(); }
export function disableSync() { useSync.setState({ enabled: false, userOff: true, status: 'idle', error: null }); }

/** Signing in turns sync on, unless the user switched it off before. */
function autoEnable() {
  const s = useSync.getState();
  if (!authConfigured || !useSync.persist.hasHydrated() || !useAuth.getState().profile || s.enabled || s.userOff) return;
  enableSync();
}

/** Removes this account's copy from the server and switches sync off. The data on this phone stays. */
export async function deleteCloudData(): Promise<string | null> {
  try {
    const token = await getAccessToken();
    if (!token) return 'Sign in again first.';
    await call(token, 'DELETE');
    useSync.getState().reset();
    useSync.setState({ enabled: false, userOff: true });
    return null;
  } catch (e) { return (e as Error).message; }
}

/** Syncs on start, when the app returns to the foreground, every 5 minutes, and a few seconds after an edit. */
export function startSync(): () => void {
  let stampTimer: ReturnType<typeof setTimeout> | null = null;
  let syncTimer: ReturnType<typeof setTimeout> | null = null;
  const onChange = () => {
    if (applying || !useSync.getState().enabled) return;
    if (stampTimer) clearTimeout(stampTimer);
    stampTimer = setTimeout(track, 400);
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => { void syncNow(); }, 5000);
  };
  const subs = [useStore.subscribe(onChange), useStudy.subscribe(onChange), useSettings.subscribe(onChange), useExtras.subscribe(onChange), usePluginOptionsStore.subscribe(onChange)];
  const app = AppState.addEventListener('change', (st) => { if (st === 'active') void syncNow(); });
  const every = setInterval(() => { void syncNow(); }, 5 * 60 * 1000);
  const first = setTimeout(() => { autoEnable(); void syncNow(); }, 3000);
  const hydrated = useSync.persist.onFinishHydration(() => setTimeout(autoEnable, 500));
  const auth = useAuth.subscribe((s, p) => { if (s.profile && !p.profile) { autoEnable(); void syncNow(); } });
  return () => { subs.forEach((u) => u()); app.remove(); clearInterval(every); clearTimeout(first); hydrated(); auth(); if (stampTimer) clearTimeout(stampTimer); if (syncTimer) clearTimeout(syncTimer); };
}

export { TOMB };
