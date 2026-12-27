import { create } from 'zustand';

/** The app the user asked to unlock from the block screen. Set when the app is opened with .../unlock?pkg=...&app=... */
interface UnlockState { target: { pkg: string; app: string } | null; open: (pkg: string, app: string) => void; close: () => void }
export const useUnlock = create<UnlockState>()((set) => ({
  target: null,
  open: (pkg, app) => set({ target: { pkg, app } }),
  close: () => set({ target: null }),
}));
