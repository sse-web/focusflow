import { uid, useExtras } from '../extras/store';
import { PACKS_URL } from './downloads';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { useShield } from '../shield';
import { focusActive, useTimer } from '../timer';
import { addWords, parseIndex, type Pack } from './packData';

export type { Pack };

export interface Installed { pack: Pack; keywords?: string[]; channels?: string[] }
interface Packs { installed: Record<string, Installed> }

export const usePacks = create<Packs>()(
  persist(() => ({ installed: {} }) as Packs, { name: 'focusflow-packs', version: 1, storage: createJSONStorage(() => AsyncStorage) })
);

export async function fetchPacks(): Promise<Pack[]> {
  if (!PACKS_URL) throw new Error('This build has no pack download address.');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(PACKS_URL, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error(`The download server answered ${r.status}.`);
    return parseIndex(await r.json());
  } finally { clearTimeout(timer); }
}

/** New study words let more videos through, so lists can't change during a focus session. */
export const studyLocked = () => focusActive(useTimer.getState());

export async function installPack(pack: Pack): Promise<void> {
  const entry: Installed = { pack };
  if (pack.type === 'study') {
    if (studyLocked()) throw new Error('Finish the focus session first.');
    const sh = useShield.getState();
    const k = addWords(sh.studyKeywords, pack.keywords ?? []);
    const c = addWords(sh.studyChannels, pack.channels ?? []);
    sh.update({ studyKeywords: k.next, studyChannels: c.next });
    entry.keywords = k.added; entry.channels = c.added;
  }
  if (pack.type === 'cards') {
    const today = new Date().toISOString().slice(0, 10);
    useExtras.setState((s) => ({ notes: [...s.notes, ...(pack.cards ?? []).map((c) => ({ id: uid(), kind: 'formula' as const, subject: pack.name, q: c.q, a: c.a, box: 0, due: today, pack: pack.id }))] }));
  }
  usePacks.setState((s) => ({ installed: { ...s.installed, [pack.id]: entry } }));
}

export function removePack(id: string): void {
  const entry = usePacks.getState().installed[id];
  if (!entry) return;
  if (entry.pack.type === 'cards') useExtras.setState((s) => ({ notes: s.notes.filter((n) => n.pack !== id) }));
  if (entry.pack.type === 'study') {
    if (studyLocked()) throw new Error('Finish the focus session first.');
    const sh = useShield.getState();
    sh.update({
      studyKeywords: sh.studyKeywords.filter((x) => !entry.keywords?.includes(x)),
      studyChannels: sh.studyChannels.filter((x) => !entry.channels?.includes(x)),
    });
  }
  usePacks.setState((s) => { const installed = { ...s.installed }; delete installed[id]; return { installed }; });
}
