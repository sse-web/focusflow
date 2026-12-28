import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { defaultOptionsOf, type PluginExtension, type PluginId } from './engine';

interface OptionsState {
  values: Partial<Record<PluginId, Record<string, any>>>;
  setOption: (id: PluginId, key: string, value: any) => void;
  resetOptions: (id: PluginId) => void;
}

export const usePluginOptionsStore = create<OptionsState>()(
  persist(
    (set) => ({
      values: {},
      setOption: (id, key, value) =>
        set((s) => ({ values: { ...s.values, [id]: { ...(s.values[id] ?? {}), [key]: value } } })),
      resetOptions: (id) =>
        set((s) => {
          const next = { ...s.values };
          delete next[id];
          return { values: next };
        }),
    }),
    { name: 'focusflow-plugin-options', version: 1, storage: createJSONStorage(() => AsyncStorage) }
  )
);

export function usePluginOptions(ext: PluginExtension): Record<string, any> {
  const saved = usePluginOptionsStore((s) => s.values[ext.id]);
  return { ...defaultOptionsOf(ext), ...(saved ?? {}) };
}

/** One setting of one plugin, for the feature that uses it. A saved value of the wrong type falls back to the default. */
export function useOption<T extends string | number | boolean>(id: PluginId, key: string, fallback: T): T {
  const v = usePluginOptionsStore((s) => s.values[id]?.[key]);
  return typeof v === typeof fallback ? (v as T) : fallback;
}
