/** Which buttons a plugin row shows. No React, so the tests can run it. */
export type Action = 'add' | 'open' | 'setup' | 'download' | 'install' | 'update' | 'remove';
export type BuiltinId = 'timelock' | 'widget' | 'wallpaper' | 'focusmodes' | 'syllabus' | 'habits' | 'revision' | 'rooms' | 'parking' | 'pickups' | 'export' | 'themes' | 'grayscale';
export type Builtins = Partial<Record<BuiltinId, boolean>>;

/** Until the user chooses, a feature already in use stays on, so an update never switches it off. */
export const builtinOn = (id: BuiltinId, chosen: Builtins, inUse: { timers: boolean; wallpaper: boolean; social?: boolean }): boolean =>
  chosen[id] ?? (id === 'timelock' ? inUse.timers : id === 'wallpaper' ? inUse.wallpaper : id === 'rooms' ? !!inUse.social : false);

export const appActions = (on: boolean): Action[] => (on ? ['open', 'remove'] : ['add']);

/** Downloads have no setup step. */
export const downloadActions = (have: number, total: number): Action[] => [
  ...(have < total || total === 0 ? (['download'] as Action[]) : []),
  ...(have > 0 ? (['remove'] as Action[]) : []),
];

export const apkActions = (installed: boolean, trusted: boolean, released: boolean, newer: boolean): Action[] => [
  ...(released && (!installed || newer) ? ([installed ? 'update' : 'install'] as Action[]) : []),
  ...(installed && trusted ? (['setup'] as Action[]) : []),
  ...(installed ? (['remove'] as Action[]) : []),
];
