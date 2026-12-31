import { requireNativeModule } from 'expo';

export interface InstalledApp { packageName: string; label: string }
export interface AppTimerState { pkg: string; usedSec: number; limitSec: number; strikeCount: number; cooldownUntil: number; studyPaused: boolean }
export interface ScrollStats { date: string; total: number; limit: number; byPkg: Record<string, number> }

export interface PluginStatus { id: 'shield' | 'reels' | 'quiet'; packageName: string; installed: boolean; trusted: boolean; ready: boolean; versionName: string; versionCode: number }

interface Native {
  hasUsageAccess(): boolean;
  hasOverlayPermission(): boolean;
  openUsageAccessSettings(): void;
  openOverlaySettings(): void;
  isDeviceAdmin(): boolean;
  requestDeviceAdmin(): void;
  removeDeviceAdmin(): void;
  hasDndAccess(): boolean;
  openDndSettings(): void;
  setDnd(on: boolean): void;
  updateWidget(json: string): void;
  setConfig(json: string): void;
  start(): void;
  getBlockCounts(): string;
  getBlockEvents(): string;
  grantUnlock(pkg: string, minutes: number): boolean;
  getAppTimerStates(): string;
  getScrollStats(): string;
  launchApp(pkg: string): void;
  listApps(): Promise<InstalledApp[]>;
  appIcon(packageName: string): Promise<string>;
  importImage(uri: string): Promise<string>;
  renderCountdownPreview(json: string): Promise<string>;
  setCountdownWallpaper(json: string): Promise<string>;
  refreshCountdownWallpaper(json: string): Promise<string>;
  clearCountdownWallpaper(): void;
  pinWidget(): boolean;
  pickups(): string;
  canGrayscale(): boolean;
  setGrayscale(on: boolean): void;
  packageName(): string;
  shareFile(name: string, content: string, mime: string): Promise<boolean>;
  shareReport(json: string): Promise<boolean>;
  downloadFile(json: string): Promise<string>;
  installedDownloads(): string;
  removeDownloads(kind: string): void;
  getPlugins(): string;
  readLanguage(code: string): string;
  soundFile(name: string): string;
  installPlugin(json: string): Promise<string>;
  openPlugin(packageName: string): void;
  uninstallPlugin(packageName: string): void;
  updateInfo(): string;
  installedSha(): Promise<string>;
  canInstallPackages(): boolean;
  openInstallSettings(): void;
  isMetered(): boolean;
  prepareUpdate(plan: string): Promise<string>;
  updateProgress(): string;
  cancelUpdate(): void;
  installUpdate(): void;
  updateResult(): string;
  clearUpdateFiles(): void;
}

let native: Native | null = null;
try { native = requireNativeModule<Native>('FocusGuard'); } catch { native = null; } // e.g. Expo Go

/** Bridge to the Kotlin blocker. Every call is safe to make when the native module is missing. */
export const FocusGuard = {
  available: native !== null,
  hasUsageAccess: () => native?.hasUsageAccess() ?? false,
  hasOverlayPermission: () => native?.hasOverlayPermission() ?? false,
  openUsageAccessSettings: () => native?.openUsageAccessSettings(),
  openOverlaySettings: () => native?.openOverlaySettings(),
  isDeviceAdmin: () => native?.isDeviceAdmin() ?? false,
  requestDeviceAdmin: () => native?.requestDeviceAdmin(),
  removeDeviceAdmin: () => native?.removeDeviceAdmin(),
  hasDndAccess: () => native?.hasDndAccess() ?? false,
  openDndSettings: () => native?.openDndSettings(),
  setDnd: (on: boolean) => native?.setDnd(on),
  updateWidget: (json: string) => native?.updateWidget(json),
  setConfig: (json: string) => native?.setConfig(json),
  start: () => native?.start(),
  getBlockEvents: (): { p: string; l: string; t: number }[] => { try { return JSON.parse(native?.getBlockEvents() ?? '[]'); } catch { return []; } },
  grantUnlock: (pkg: string, minutes: number): boolean => native?.grantUnlock(pkg, minutes) ?? false,
  launchApp: (pkg: string) => native?.launchApp(pkg),
  getAppTimerStates: (): AppTimerState[] => { try { return JSON.parse(native?.getAppTimerStates() ?? '[]'); } catch { return []; } },
  getScrollStats: (): ScrollStats => { const none = { date: '', total: 0, limit: 100, byPkg: {} }; try { return native ? JSON.parse(native.getScrollStats()) : none; } catch { return none; } },
  getBlockCounts: (): Record<string, number> => { try { return JSON.parse(native?.getBlockCounts() ?? '{}'); } catch { return {}; } },
  appIcon: async (packageName: string): Promise<string> => (native ? await native.appIcon(packageName) : ''),
  listApps: async (): Promise<InstalledApp[]> => (native ? await native.listApps() : []),

  // ---- exam countdown wallpaper ----
  importImage: async (uri: string): Promise<string> => { if (!native) throw new Error('Needs the installed app.'); return native.importImage(uri); },
  renderCountdownPreview: async (json: string): Promise<string> => (native ? await native.renderCountdownPreview(json) : ''),
  setCountdownWallpaper: async (json: string): Promise<string> => (native ? await native.setCountdownWallpaper(json) : 'Needs the installed app.'),
  refreshCountdownWallpaper: async (json: string): Promise<string> => (native ? await native.refreshCountdownWallpaper(json) : ''),
  clearCountdownWallpaper: (): void => { native?.clearCountdownWallpaper(); },
  pinWidget: (): boolean => native?.pinWidget() ?? false,
  pickups: (): { pickups: number; byHour: number[]; apps: { pkg: string; name: string; minutes: number }[] } | null => { try { const j = native?.pickups(); return j ? JSON.parse(j) : null; } catch { return null; } },
  canGrayscale: (): boolean => native?.canGrayscale() ?? false,
  setGrayscale: (on: boolean) => native?.setGrayscale(on),
  packageName: (): string => native?.packageName() ?? 'sse.world.focusflow.full',
  shareFile: async (name: string, content: string, mime: string): Promise<boolean> => (native ? native.shareFile(name, content, mime) : false),
  shareReport: async (json: string): Promise<boolean> => (native ? native.shareReport(json) : false),
  downloadFile: async (json: string): Promise<string> => { if (!native) throw new Error('Needs the installed app.'); return native.downloadFile(json); },
  installedDownloads: (): { languages: string[]; sounds: string[] } => { try { return { languages: [], sounds: [], ...JSON.parse(native?.installedDownloads() ?? '{}') }; } catch { return { languages: [], sounds: [] }; } },
  removeDownloads: (kind: string) => native?.removeDownloads(kind),

  // ---- companion plugins ----
  readLanguage: (code: string): string => native?.readLanguage(code) ?? '',
  soundFile: (name: string): string => native?.soundFile(name) ?? '',
  getPlugins: (): PluginStatus[] => { try { return JSON.parse(native?.getPlugins() ?? '[]'); } catch { return []; } },
  installPlugin: async (json: string): Promise<string> => { if (!native) throw new Error('Needs the installed app.'); return native.installPlugin(json); },
  openPlugin: (packageName: string) => native?.openPlugin(packageName),
  uninstallPlugin: (packageName: string) => native?.uninstallPlugin(packageName),

  // ---- in-app updates ----
  updateInfo: (): { versionCode: number; versionName: string; size: number } | null => { try { return native ? JSON.parse(native.updateInfo()) : null; } catch { return null; } },
  installedSha: async (): Promise<string> => (native ? await native.installedSha() : ''),
  canInstallPackages: () => native?.canInstallPackages() ?? false,
  openInstallSettings: () => native?.openInstallSettings(),
  isMetered: () => native?.isMetered() ?? true,
  prepareUpdate: async (plan: string): Promise<string> => { if (!native) throw new Error('Updates need the installed app.'); return native.prepareUpdate(plan); },
  updateProgress: (): { stage: string; done: number; total: number; error: string | null; usedPatch: boolean; patchProblem: string | null; downloaded: number } => {
    try { return native ? JSON.parse(native.updateProgress()) : { stage: 'idle', done: 0, total: 0, error: null, usedPatch: false, patchProblem: null, downloaded: 0 }; } catch { return { stage: 'idle', done: 0, total: 0, error: null, usedPatch: false, patchProblem: null, downloaded: 0 }; }
  },
  cancelUpdate: () => native?.cancelUpdate(),
  installUpdate: () => native?.installUpdate(),
  updateResult: (): { state: string; message: string | null; completedAt: number } => { try { return native ? { completedAt: 0, ...JSON.parse(native.updateResult()) } : { state: '', message: null, completedAt: 0 }; } catch { return { state: '', message: null, completedAt: 0 }; } },
  clearUpdateFiles: () => native?.clearUpdateFiles(),
};
