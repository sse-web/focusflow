import { EDITION } from './edition';
import { AppState } from 'react-native';
import { create } from 'zustand';
import { FocusGuard } from '../modules/focus-guard';
import { compareSemver } from './version';
import { useSettings } from './settings';
import { useTimer } from './timer';

/**
 * In-app updates from the SSE APK website, without the Play Store.
 * The website answers with the newest version, the full APK, and small patches from recent versions. The app picks the patch that
 * matches the APK installed on this phone and rebuilds the new APK from it, so only the changed bytes are downloaded. If no patch
 * fits, or anything about one fails, it downloads the full APK instead. Android's installer then updates the app in place, which
 * keeps all app data.
 */
export const UPDATE_BASE = (process.env.EXPO_PUBLIC_UPDATE_URL || 'https://sse-apk.vercel.app').replace(/\/+$/, '');
export const UPDATE_SLUG = process.env.EXPO_PUBLIC_UPDATE_SLUG || 'focusflow';

/** Where the release files are published. The app reads the patch list here when the website offers none that fits. */
export const RELEASES_URL = (process.env.EXPO_PUBLIC_RELEASES_URL || 'https://github.com/sse-web/focusflow/releases').replace(/\/+$/, '');
/** Why a full download is needed: no patch was published, or none was made from the APK on this phone. */
export type PatchNote = 'none' | 'mismatch' | null;

export interface FileRef { url: string; size: number; sha256: string }
export interface PatchRef extends FileRef { fromVersion: string; fromSha256: string; algo: string }
export interface Latest { version: string; versionCode: number; notes: string; apk: FileRef; patches: PatchRef[] }

export type UpdateStatus = 'idle' | 'checking' | 'uptodate' | 'available' | 'downloading' | 'ready' | 'installing' | 'error';

interface UpdateState {
  status: UpdateStatus;
  installed: { versionCode: number; versionName: string } | null;
  latest: Latest | null;
  patch: PatchRef | null;          // the patch that fits this phone, if there is one
  stage: string; done: number; total: number;
  usedPatch: boolean | null; downloaded: number;
  patchNote: PatchNote;
  message: string | null;
  needsPermission: boolean;
  checkedAt: number;
}

export const useUpdate = create<UpdateState>()(() => ({
  status: 'idle', installed: null, latest: null, patch: null, stage: 'idle', done: 0, total: 0,
  usedPatch: null, downloaded: 0, patchNote: null, message: null, needsPermission: false, checkedAt: 0,
}));
const set = useUpdate.setState;
const get = useUpdate.getState;

export const fmtBytes = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Picks the patch made from exactly the APK that is installed here, and only if it is clearly smaller than the full file. */
export function pickPatch(latest: Latest, installedSha: string): PatchRef | null {
  const fit = latest.patches.filter((p) => p.algo === 'bsdiff-bz2' && p.fromSha256.toLowerCase() === installedSha.toLowerCase() && p.size < latest.apk.size * 0.9);
  return fit.sort((a, b) => a.size - b.size)[0] ?? null;
}

async function getJson(url: string): Promise<any> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error(`The update server answered ${r.status}.`);
    return await r.json();
  } finally { clearTimeout(timer); }
}

/** The patch list published beside the APK, used only if it describes the very same new APK. */
export async function releasePatches(latest: Latest): Promise<PatchRef[]> {
  try {
    const base = `${RELEASES_URL}/download/v${encodeURIComponent(latest.version)}`;
    const m = await getJson(`${base}/FocusFlow-update-${EDITION}.json`);
    if (String(m?.apk?.sha256).toLowerCase() !== latest.apk.sha256.toLowerCase() || !Array.isArray(m.patches)) return [];
    return m.patches.map((p: PatchRef & { name: string }) => ({ ...p, url: `${base}/${encodeURIComponent(p.name)}` }));
  } catch { return []; }
}

export async function checkForUpdate(opts: { manual?: boolean } = {}): Promise<void> {
  const busy = get().status;
  if (!FocusGuard.available || busy === 'checking' || busy === 'downloading' || busy === 'installing') return;
  const info = FocusGuard.updateInfo();
  if (!info) return;
  set({ installed: info, status: 'checking', message: null });
  try {
    const q = `edition=${EDITION}&version=${encodeURIComponent(info.versionName)}`;
    const res = await getJson(`${UPDATE_BASE}/api/updates/${encodeURIComponent(UPDATE_SLUG)}?${q}`);
    set({ checkedAt: Date.now() });
    const l = res?.latest as Latest | undefined;
    // Compare version names, not build numbers: a rebuild of the same version must not prompt again.
    if (!res?.updateAvailable || !l || compareSemver(l.version, info.versionName) <= 0) { set({ status: 'uptodate', latest: l ?? null }); return; }

    let patch: PatchRef | null = null;
    let patchNote: PatchNote = null;
    try {
      const sha = await FocusGuard.installedSha();
      if (sha.toLowerCase() === l.apk.sha256.toLowerCase()) { set({ status: 'uptodate', latest: l }); return; }
      const offered = l.patches ?? [];
      patch = pickPatch({ ...l, patches: offered }, sha);
      if (!patch) {
        const published = await releasePatches(l);
        patch = pickPatch({ ...l, patches: published }, sha);
        if (!patch) patchNote = offered.length + published.length ? 'mismatch' : 'none';
      }
    } catch { patch = null; }
    set({ status: 'available', latest: l, patch, patchNote });
    if (useSettings.getState().autoUpdate && !FocusGuard.isMetered()) void downloadUpdate();
  } catch (e) {
    set(opts.manual ? { status: 'error', message: (e as Error).message || 'Could not check for updates.' } : { status: get().latest ? 'available' : 'idle' });
  }
}

export async function downloadUpdate(): Promise<void> {
  const { latest, patch, status } = get();
  if (!latest || status === 'downloading') return;
  set({ status: 'downloading', message: null, stage: 'check', done: 0, total: 0, usedPatch: null, downloaded: 0 });
  const poll = setInterval(() => { const p = FocusGuard.updateProgress(); set({ stage: p.stage, done: p.done, total: p.total, downloaded: p.downloaded }); }, 300);
  try {
    const plan = JSON.stringify({ apk: latest.apk, ...(patch ? { patch: { url: patch.url, size: patch.size, sha256: patch.sha256 }, fromSha256: patch.fromSha256 } : {}) });
    await FocusGuard.prepareUpdate(plan);
    const p = FocusGuard.updateProgress();
    set({ status: 'ready', usedPatch: p.usedPatch, downloaded: p.downloaded, message: p.patchProblem && !p.usedPatch ? p.patchProblem : null });
  } catch (e) {
    const m = (e as Error).message || 'The download failed.';
    set(/cancel/i.test(m) ? { status: 'available' } : { status: 'error', message: m });
  } finally { clearInterval(poll); }
}

export function cancelDownload() { FocusGuard.cancelUpdate(); }

/** Hands the ready APK to Android's installer. Pauses any active focus timer so it resumes right after installation. */
export async function installUpdate(): Promise<void> {
  if (!FocusGuard.canInstallPackages()) { set({ needsPermission: true }); FocusGuard.openInstallSettings(); return; }
  set({ status: 'installing', needsPermission: false, message: null });
  if (useTimer.getState().running) {
    await useTimer.getState().pauseForUpdate();
    // Allow AsyncStorage, native guard config, and widget state to flush before handing off to Android's installer.
    await new Promise((r) => setTimeout(r, 120));
  }
  try {
    FocusGuard.installUpdate();
  } catch (e) {
    set({ status: 'ready', message: (e as Error).message });
    void useTimer.getState().resumeAfterUpdate();
  }
}

/** Starts the checks: shortly after launch, and whenever the app comes back to the foreground. */
export function startUpdates(): () => void {
  if (!FocusGuard.available) return () => {};
  const initRes = FocusGuard.updateResult();
  const completedAt = initRes.completedAt || 0;
  // A finished install means this is the new version: the downloaded file is no longer needed.
  if (initRes.state === 'installing' || initRes.state === 'success') FocusGuard.clearUpdateFiles();

  // If a focus session was paused for this update, automatically resume it once the timer store hydrates.
  const resumeIfPausedForUpdate = () => {
    if (useTimer.getState().pausedForUpdate) {
      void useTimer.getState().resumeAfterUpdate(completedAt || undefined);
    }
  };
  if (useTimer.persist.hasHydrated()) resumeIfPausedForUpdate();
  const unsubHydrate = useTimer.persist.onFinishHydration(resumeIfPausedForUpdate);

  const first = setTimeout(() => { void checkForUpdate(); }, 5000);
  const sub = AppState.addEventListener('change', (s) => {
    if (s !== 'active') return;
    const st = get();
    if (st.status === 'installing') { // back from Android's install screen without having updated
      const r = FocusGuard.updateResult();
      set({ status: 'ready', message: r.state === 'failed' ? r.message : null });
      if (useTimer.getState().pausedForUpdate) void useTimer.getState().resumeAfterUpdate();
    } else if (st.needsPermission && FocusGuard.canInstallPackages()) {
      set({ needsPermission: false });
    } else if (Date.now() - st.checkedAt > 30 * 60 * 1000) void checkForUpdate();
  });
  return () => { clearTimeout(first); sub.remove(); unsubHydrate(); };
}
