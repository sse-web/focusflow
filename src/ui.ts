import type { BuiltinId } from './plugins/actions';
import { create } from 'zustand';

/** Small app-wide switches that are not saved, such as showing the weekly report or a plugin's page. */
export type Page = 'plugins' | BuiltinId;
interface Ui { report: boolean; showReport: () => void; hideReport: () => void; page: Page | null; openPage: (p: Page) => void; closePage: () => void }
export const useUi = create<Ui>()((set) => ({
  report: false, showReport: () => set({ report: true }), hideReport: () => set({ report: false }),
  page: null, openPage: (page) => set({ page }), closePage: () => set({ page: null }),
}));
