import { requireNativeModule } from 'expo';

export interface InstalledApp { packageName: string; label: string }

interface Native {
  hasUsageAccess(): boolean;
  hasOverlayPermission(): boolean;
  openUsageAccessSettings(): void;
  openOverlaySettings(): void;
  hasAccessibility(): boolean;
  openAccessibilitySettings(): void;
  hasDndAccess(): boolean;
  openDndSettings(): void;
  setDnd(on: boolean): void;
  updateWidget(json: string): void;
  setConfig(json: string): void;
  start(): void;
  getBlockCounts(): string;
  getBlockEvents(): string;
  grantUnlock(pkg: string, minutes: number): boolean;
  launchApp(pkg: string): void;
  listApps(): Promise<InstalledApp[]>;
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
  hasAccessibility: () => native?.hasAccessibility() ?? false,
  openAccessibilitySettings: () => native?.openAccessibilitySettings(),
  hasDndAccess: () => native?.hasDndAccess() ?? false,
  openDndSettings: () => native?.openDndSettings(),
  setDnd: (on: boolean) => native?.setDnd(on),
  updateWidget: (json: string) => native?.updateWidget(json),
  setConfig: (json: string) => native?.setConfig(json),
  start: () => native?.start(),
  getBlockEvents: (): { p: string; l: string; t: number }[] => { try { return JSON.parse(native?.getBlockEvents() ?? '[]'); } catch { return []; } },
  grantUnlock: (pkg: string, minutes: number): boolean => native?.grantUnlock(pkg, minutes) ?? false,
  launchApp: (pkg: string) => native?.launchApp(pkg),
  getBlockCounts: (): Record<string, number> => { try { return JSON.parse(native?.getBlockCounts() ?? '{}'); } catch { return {}; } },
  listApps: async (): Promise<InstalledApp[]> => (native ? await native.listApps() : []),
};
