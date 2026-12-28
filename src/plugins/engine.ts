/**
 * The extension engine. A plugin describes where it appears (slots), its page, its few settings, and what it does
 * while enabled. This file knows nothing about any particular plugin and uses no native code, so the tests can run it.
 */
import * as React from 'react';

export type PluginId =
  | 'timelock' | 'widget' | 'wallpaper' | 'focusmodes' | 'syllabus' | 'habits' | 'revision' | 'rooms' | 'parking' | 'pickups'
  | 'export' | 'themes' | 'grayscale' | 'languages' | 'sounds' | 'shield' | 'quiet' | 'reels';

export type PluginCategory = 'focus' | 'study' | 'system';

export type OptionField =
  | { key: string; label: string; desc?: string; type: 'boolean'; default: boolean }
  | { key: string; label: string; desc?: string; type: 'choice'; choices: string[]; default: string }
  | { key: string; label: string; desc?: string; type: 'number'; min?: number; max?: number; step?: number; default: number };

/** Every place in the app where a plugin can appear. */
export const SLOTS = [
  'home.header', 'home.quickActions', 'home.cards', 'home.footer',
  'tasks.header', 'tasks.footer', 'task.actions',
  'focus.header', 'focus.beforeStart', 'focus.active', 'focus.controls', 'focus.footer', 'focus.overlay',
  'shield.header', 'shield.sections', 'shield.footer',
  'analytics.header', 'analytics.cards', 'analytics.footer',
  'more.header', 'more.rows', 'more.footer',
  'settings.rows', 'report.sections', 'exams.actions', 'global.overlays',
] as const;
export type SlotName = (typeof SLOTS)[number];
export type SlotMode = 'stack' | 'row' | 'grid' | 'replace';

export interface SessionCtx { completed: boolean; strict: boolean }

export interface PluginExtension {
  id: PluginId;
  kind: 'app' | 'download' | 'apk';
  name: string;
  icon: string;                     // an Ionicons name
  category: PluginCategory;
  packageName?: string;
  order?: number;                   // lower comes first inside a slot
  optionsSchema?: OptionField[];    // every key here must be read by the feature it belongs to
  slots?: Partial<Record<SlotName, React.ComponentType<any>>>;
  /** For slots that replace a screen's own content: a hook saying whether this plugin takes over right now. */
  replaces?: Partial<Record<SlotName, () => boolean>>;
  page?: React.ComponentType<{ onClose: () => void }>;
  onOpen?: () => void;              // a More tile that acts at once instead of opening a page
  openLabel?: 'hub.widgetAdd';
  hooks?: {
    onMount?: () => void | (() => void);        // runs only while the plugin is enabled
    onSessionStart?: (ctx: SessionCtx) => void; // a focus session starts or resumes
    onSessionEnd?: (ctx: SessionCtx) => void;   // it pauses, stops or finishes
  };
}

/** A component that is only loaded when it is first drawn, so listing plugins stays cheap and testable. */
export function view(load: () => React.ComponentType<any>, extra?: object): React.ComponentType<any> {
  return function PluginView(props: object) { return React.createElement(load(), { ...extra, ...props }); };
}

export function defaultOptionsOf(ext: PluginExtension): Record<string, any> {
  return Object.fromEntries((ext.optionsSchema ?? []).map((f) => [f.key, f.default]));
}

export function definePlugin(ext: PluginExtension): PluginExtension {
  // A plugin with a page or an action gets its row in More without writing one.
  if ((ext.page || ext.onOpen) && !ext.slots?.['more.rows']) {
    ext.slots = { ...ext.slots, 'more.rows': view(() => require('../components/MoreRow').default, { id: ext.id }) };
  }
  return ext;
}

/** Lite never sees a companion app. */
export const allowed = (ext: PluginExtension, full: boolean) => full || ext.kind !== 'apk';

export function resolveSlot(exts: PluginExtension[], slot: SlotName, full: boolean, enabled: (e: PluginExtension) => boolean): PluginExtension[] {
  return exts.filter((e) => allowed(e, full) && !!e.slots?.[slot] && enabled(e)).sort((a, b) => (a.order ?? 100) - (b.order ?? 100) || a.id.localeCompare(b.id));
}

/** Mounts and unmounts plugins as they are switched, and tells the mounted ones about sessions. */
export function createLifecycle(exts: PluginExtension[], full: boolean, strict: () => boolean, onError: (id: string, e: unknown) => void = () => {}) {
  const mounted = new Map<PluginId, (() => void) | null>();
  let active = false;
  const safe = <T,>(id: string, fn: () => T): T | undefined => { try { return fn(); } catch (e) { onError(id, e); return undefined; } };
  const byId = (id: PluginId) => exts.find((e) => e.id === id)!;

  return {
    sync(enabled: (e: PluginExtension) => boolean) {
      for (const e of exts) {
        const want = allowed(e, full) && enabled(e);
        if (want && !mounted.has(e.id)) {
          const stop = safe(e.id, () => e.hooks?.onMount?.());
          mounted.set(e.id, typeof stop === 'function' ? stop : null);
          if (active) safe(e.id, () => e.hooks?.onSessionStart?.({ completed: false, strict: strict() }));
        } else if (!want && mounted.has(e.id)) {
          const stop = mounted.get(e.id);
          mounted.delete(e.id);
          if (stop) safe(e.id, stop);
        }
      }
    },
    session(now: boolean, completed = false) {
      if (now === active) return;
      active = now;
      for (const id of mounted.keys()) {
        const h = byId(id).hooks;
        safe(id, () => (now ? h?.onSessionStart : h?.onSessionEnd)?.({ completed, strict: strict() }));
      }
    },
    mounted: () => [...mounted.keys()],
    stop() { for (const [id, stop] of mounted) if (stop) safe(id, stop); mounted.clear(); },
  };
}
