import { useSettings } from '../settings';
import { useShield } from '../shield';
import { useStudy } from '../study';
import { useSocial } from '../social';
import { builtinOn, type BuiltinId } from './actions';

export const isBuiltinOn = (id: BuiltinId): boolean =>
  builtinOn(id, useSettings.getState().builtins, { timers: useShield.getState().appTimers.length > 0, wallpaper: !!useStudy.getState().wallpaper, social: useSocial.getState().joined });

export function useBuiltin(id: BuiltinId): boolean {
  const chosen = useSettings((s) => s.builtins);
  const timers = useShield((s) => s.appTimers.length > 0);
  const wallpaper = useStudy((s) => !!s.wallpaper);
  const social = useSocial((s) => s.joined);
  return builtinOn(id, chosen, { timers, wallpaper, social });
}

export function setBuiltin(id: BuiltinId, on: boolean): void {
  const s = useSettings.getState();
  s.set({ builtins: { ...s.builtins, [id]: on } });
}
