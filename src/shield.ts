import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type BlockMode = 'ALLOW_ONLY' | 'BLOCK_SELECTED';
export type UnlockMode = 'off' | 'wait' | 'phrase';

/** days: 1 = Monday ... 7 = Sunday. Times are minutes since midnight; end < start runs past midnight. */
export interface Schedule { id: string; name: string; days: number[]; startMin: number; endMin: number; enabled: boolean }

/** The rules a profile remembers. The active profile's rules live at the top level of the store. */
export interface Profile { id: string; name: string; mode: BlockMode; blocked: string[]; allowed: string[]; schedules: Schedule[] }
export interface Bedtime { on: boolean; startMin: number; endMin: number; windDownMin: number }

/** A usage window for one app. When it is used up, a cooldown starts: 10 min, then 20, 30 ... up to 60. */
export interface AppTimerRule { pkg: string; limitMin: number; enabled: boolean; exemptStudy: boolean; since?: number }
/** A rule can be edited for 5 minutes after it is set, then not until 24 hours after that. */
export const EDIT_MS = 5 * 60_000, LOCK_MS = 24 * 3600_000;
export const ruleEditable = (r: AppTimerRule, now = Date.now()) => { const age = now - (r.since ?? 0); return age < EDIT_MS || age >= LOCK_MS; };
/** An edit after the 24 hours starts a new 5-minute window. */
export const stampRule = (r: AppTimerRule, now = Date.now()): AppTimerRule => (now - (r.since ?? 0) >= LOCK_MS ? { ...r, since: now } : r);
export const TIMER_WINDOWS = [5, 10, 15, 20, 30, 45, 60];

export interface ScrollLimit { enabled: boolean; dailyLimit: number; apps: string[] }
export const SHORT_PLATFORMS: [string, string[]][] = [
  ['YouTube Shorts', ['com.google.android.youtube']],
  ['Facebook Reels', ['com.facebook.katana', 'com.facebook.lite']],
  ['Instagram Reels', ['com.instagram.android']],
  ['TikTok', ['com.zhiliaoapp.musically', 'com.ss.android.ugc.trill']],
];
const defaultScrollLimit = (): ScrollLimit => ({ enabled: false, dailyLimit: 100, apps: SHORT_PLATFORMS.flatMap(([, p]) => p) });

export const DEFAULT_STUDY_KEYWORDS = [
  'lecture', 'jee', 'neet', 'physics', 'chemistry', 'maths', 'ncert', 'one shot', 'revision', 'pyq', 'class', 'tutorial',
  'coding', 'dsa', 'live class', 'marathon', 'course', 'exam', 'solution', 'chapter',
];

/** Version 1 (app 3.3.0) had no timers, study words or scroll limit. Everything it did save is kept as it was. */
export function migrateShield(persisted: unknown, version: number): Record<string, unknown> {
  const p = (persisted && typeof persisted === 'object' ? persisted : {}) as Record<string, unknown>;
  if (version >= 2) return p;
  return {
    ...p,
    appTimers: Array.isArray(p.appTimers) ? p.appTimers : [],
    studyKeywords: Array.isArray(p.studyKeywords) ? p.studyKeywords : [...DEFAULT_STUDY_KEYWORDS],
    studyChannels: Array.isArray(p.studyChannels) ? p.studyChannels : [],
    scrollLimit: { ...defaultScrollLimit(), ...(p.scrollLimit as Partial<ScrollLimit> | undefined) },
  };
}

/** Websites that can be blocked with one tap (Full edition). Subdomains such as m.youtube.com are covered too. */
export const SITE_PRESETS: [string, string[]][] = [
  ['YouTube', ['youtube.com', 'youtu.be']], ['Facebook', ['facebook.com', 'fb.com']], ['Instagram', ['instagram.com']], ['TikTok', ['tiktok.com']],
  ['X', ['x.com', 'twitter.com']], ['Snapchat', ['snapchat.com']], ['Reddit', ['reddit.com']], ['Netflix', ['netflix.com']],
];

export const PRESETS: [string, string[]][] = [
  ['YouTube', ['com.google.android.youtube']],
  ['Facebook', ['com.facebook.katana', 'com.facebook.lite']],
  ['Instagram', ['com.instagram.android']],
  ['TikTok', ['com.zhiliaoapp.musically', 'com.ss.android.ugc.trill']],
  ['X', ['com.twitter.android']],
  ['Snapchat', ['com.snapchat.android']],
  ['Reddit', ['com.reddit.frontpage']],
  ['Netflix', ['com.netflix.mediaclient']],
];
const ALL_PRESET_PKGS = PRESETS.flatMap(([, p]) => p);
const SOCIAL = ['com.instagram.android', 'com.zhiliaoapp.musically', 'com.ss.android.ugc.trill', 'com.snapchat.android', 'com.twitter.android', 'com.facebook.katana', 'com.facebook.lite'];
const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];
const newId = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

/** Ready-made profiles. Their schedules start switched off so nothing changes until the user turns them on. */
const DEFAULT_PROFILES: Profile[] = [
  { id: 'study', name: 'Study', mode: 'ALLOW_ONLY', blocked: ALL_PRESET_PKGS, allowed: [], schedules: [] },
  { id: 'sleep', name: 'Sleep', mode: 'BLOCK_SELECTED', blocked: ALL_PRESET_PKGS, allowed: [],
    schedules: [{ id: 'sleep-night', name: 'Night', days: ALL_DAYS, startMin: 1380, endMin: 420, enabled: false }] },
  { id: 'weekend', name: 'Weekend', mode: 'BLOCK_SELECTED', blocked: SOCIAL, allowed: [],
    schedules: [{ id: 'weekend-morning', name: 'Weekend morning', days: [6, 7], startMin: 540, endMin: 720, enabled: false }] },
];

interface Shield {
  enabled: boolean;
  mode: BlockMode;
  blocked: string[];
  allowed: string[];
  strict: boolean;
  schedules: Schedule[];
  profiles: Profile[];
  activeProfileId: string;
  bedtime: Bedtime;
  unlockMode: UnlockMode;
  unlockMinutes: number;
  unlocks: { p: string; t: number }[];
  webOn: boolean;
  adultOn: boolean;
  sites: string[];
  appTimers: AppTimerRule[];
  uninstallOkUntil: number; // set by the emailed code
  studyKeywords: string[];
  words: string[]; // Shield+: searches and addresses containing one of these are covered
  studyChannels: string[];
  scrollLimit: ScrollLimit;
  update: (p: Partial<Pick<Shield, 'enabled' | 'mode' | 'blocked' | 'allowed' | 'strict' | 'bedtime' | 'unlockMode' | 'unlockMinutes' | 'webOn' | 'adultOn' | 'sites' | 'appTimers' | 'uninstallOkUntil' | 'studyKeywords' | 'studyChannels' | 'words' | 'scrollLimit'>>) => void;
  upsertSchedule: (s: Schedule) => void;
  removeSchedule: (id: string) => void;
  switchProfile: (id: string) => void;
  addProfile: (name: string) => void;
  removeProfile: (id: string) => void;
  logUnlock: (pkg: string) => void;
}

type Rules = Pick<Shield, 'mode' | 'blocked' | 'allowed' | 'schedules'>;
const rules = (s: Rules): Rules => ({ mode: s.mode, blocked: s.blocked, allowed: s.allowed, schedules: s.schedules });

export const useShield = create<Shield>()(
  persist(
    (set) => ({
      enabled: true,
      mode: 'ALLOW_ONLY',
      blocked: ALL_PRESET_PKGS,
      allowed: [],
      strict: false,
      schedules: [],
      profiles: DEFAULT_PROFILES,
      activeProfileId: 'study',
      bedtime: { on: false, startMin: 1350, endMin: 390, windDownMin: 30 },
      unlockMode: 'off',
      unlockMinutes: 5,
      unlocks: [],
      webOn: true,
      adultOn: true,
      sites: SITE_PRESETS.flatMap(([, d]) => d),
      appTimers: [],
      uninstallOkUntil: 0,
      studyKeywords: [...DEFAULT_STUDY_KEYWORDS], words: [],
      studyChannels: [],
      scrollLimit: defaultScrollLimit(),
      update: (p) => set(p),
      upsertSchedule: (s) => set((st) => ({ schedules: st.schedules.some((x) => x.id === s.id) ? st.schedules.map((x) => (x.id === s.id ? s : x)) : [...st.schedules, s] })),
      removeSchedule: (id) => set((st) => ({ schedules: st.schedules.filter((x) => x.id !== id) })),

      // Switching saves the current rules into the old profile and loads the new profile's rules.
      switchProfile: (id) => set((st) => {
        const target = st.profiles.find((p) => p.id === id);
        if (!target || id === st.activeProfileId) return st;
        const profiles = st.profiles.map((p) => (p.id === st.activeProfileId ? { ...p, ...rules(st) } : p));
        return { profiles, activeProfileId: id, mode: target.mode, blocked: target.blocked, allowed: target.allowed, schedules: target.schedules };
      }),
      addProfile: (name) => set((st) => {
        const n = name.trim().slice(0, 20);
        if (!n || st.profiles.length >= 8) return st;
        const mine: Profile = { id: newId(), name: n, ...rules(st), schedules: st.schedules.map((x) => ({ ...x, id: newId() })) };
        const profiles = st.profiles.map((p) => (p.id === st.activeProfileId ? { ...p, ...rules(st) } : p));
        return { profiles: [...profiles, mine], activeProfileId: mine.id };
      }),
      removeProfile: (id) => set((st) => (st.profiles.length <= 1 || id === st.activeProfileId ? st : { profiles: st.profiles.filter((p) => p.id !== id) })),
      logUnlock: (p) => set((st) => ({ unlocks: [...st.unlocks, { p, t: Date.now() }].slice(-100) })),
    }),
    {
      name: 'focusflow-shield',
      version: 2,
      migrate: (persisted, version) => migrateShield(persisted, version) as unknown as Shield,
      storage: createJSONStorage(() => AsyncStorage),
      // The active profile is saved from the live top-level rules, so the stored list is always current.
      partialize: (s) => ({
        enabled: s.enabled, mode: s.mode, blocked: s.blocked, allowed: s.allowed, strict: s.strict, schedules: s.schedules,
        profiles: s.profiles.map((p) => (p.id === s.activeProfileId ? { ...p, ...rules(s) } : p)), activeProfileId: s.activeProfileId,
        bedtime: s.bedtime, unlockMode: s.unlockMode, unlockMinutes: s.unlockMinutes, unlocks: s.unlocks, webOn: s.webOn, adultOn: s.adultOn, sites: s.sites,
        appTimers: s.appTimers, uninstallOkUntil: s.uninstallOkUntil, studyKeywords: s.studyKeywords, studyChannels: s.studyChannels, words: s.words, scrollLimit: s.scrollLimit,
      }),
    }
  )
);
