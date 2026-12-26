import { create } from 'zustand';

/** Small app-wide switches that are not saved, such as showing the weekly report. */
interface Ui { report: boolean; showReport: () => void; hideReport: () => void }
export const useUi = create<Ui>()((set) => ({ report: false, showReport: () => set({ report: true }), hideReport: () => set({ report: false }) }));
