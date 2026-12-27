import { useSettings } from '../settings';
import { useShield } from '../shield';
import { useSocial } from '../social';
import { useStudy } from '../study';
import { builtinOn, type BuiltinId } from './actions';
import { usePlugins } from './bridge';
import type { PluginExtension } from './engine';
import { isBuiltinOn } from './useBuiltin';
import { FocusGuard, type PluginStatus } from '../../modules/focus-guard';

type Apks = Partial<Record<string, PluginStatus>>;
const installed = (apks: Apks, id: string) => !!apks[id]?.installed && !!apks[id]?.trusted;

/** Outside React: switches for app plugins, installed and signed for companion apps, always for downloads. */
export function isEnabled(e: PluginExtension): boolean {
  if (e.kind === 'app') return isBuiltinOn(e.id as BuiltinId);
  if (e.kind === 'download') return true;
  return installed(Object.fromEntries(FocusGuard.getPlugins().map((p) => [p.id, p])), e.id);
}

export function useEnabled(): (e: PluginExtension) => boolean {
  const chosen = useSettings((s) => s.builtins);
  const timers = useShield((s) => s.appTimers.length > 0);
  const wallpaper = useStudy((s) => !!s.wallpaper);
  const social = useSocial((s) => s.joined);
  const apks = usePlugins();
  return (e) => (e.kind === 'app' ? builtinOn(e.id as BuiltinId, chosen, { timers, wallpaper, social }) : e.kind === 'download' ? true : installed(apks, e.id));
}
