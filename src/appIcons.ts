import { FocusGuard } from '../modules/focus-guard';

const cache = new Map<string, string>();
const pending = new Map<string, Promise<string>>();

export const cachedIcon = (pkg: string): string => cache.get(pkg) ?? '';

/** Each icon is drawn once per run. A failed one is not kept, so it is tried again later. */
export function loadIcon(pkg: string): Promise<string> {
  const have = cache.get(pkg);
  if (have) return Promise.resolve(have);
  let p = pending.get(pkg);
  if (!p) {
    p = FocusGuard.appIcon(pkg).catch(() => '').then((uri) => { if (uri) cache.set(pkg, uri); pending.delete(pkg); return uri; });
    pending.set(pkg, p);
  }
  return p;
}
