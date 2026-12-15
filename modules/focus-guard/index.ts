import { requireNativeModule } from 'expo';

export interface InstalledApp { packageName: string; label: string }

interface Native {
  hasUsageAccess(): boolean;
  hasOverlayPermission(): boolean;
  openUsageAccessSettings(): void;
  openOverlaySettings(): void;
  setConfig(json: string): void;
  start(): void;
  getBlockCounts(): string;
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
  setConfig: (json: string) => native?.setConfig(json),
  start: () => native?.start(),
  getBlockCounts: (): Record<string, number> => { try { return JSON.parse(native?.getBlockCounts() ?? '{}'); } catch { return {}; } },
  listApps: async (): Promise<InstalledApp[]> => (native ? await native.listApps() : []),
};
