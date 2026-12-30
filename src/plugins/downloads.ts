import { create } from 'zustand';
import { FocusGuard } from '../../modules/focus-guard';

/** The list of downloadable files: the same index.json that holds the themes and study words. */
export const PACKS_URL = process.env.EXPO_PUBLIC_PACKS_URL || '';

export type Kind = 'languages' | 'sounds';
export interface PackFile { kind: Kind; name: string; path: string; size: number; sha256: string }

export const useDownloads = create<{ languages: string[]; sounds: string[] }>()(() => FocusGuard.installedDownloads());
const reread = () => useDownloads.setState(FocusGuard.installedDownloads());

/** Keeps only well-formed entries: the list comes from the network. */
export function parseFiles(body: unknown): PackFile[] {
  const list = (body as { files?: unknown })?.files;
  if (!Array.isArray(list)) return [];
  const safe = { languages: /^[A-Za-z-]{2,8}\.json$/, sounds: /^[a-z]{2,12}\.wav$/ };
  return (list as PackFile[]).filter((f) => !!f && Object.prototype.hasOwnProperty.call(safe, f.kind) && safe[f.kind].test(f.name)
    && /^(\.\.\/locales\/|sounds\/)[A-Za-z-]+\.(json|wav)$/.test(f.path) && /^[0-9a-f]{64}$/.test(f.sha256));
}

export async function fetchFiles(): Promise<PackFile[]> {
  if (!PACKS_URL) throw new Error('This build has no download address.');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(PACKS_URL, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error(`The download server answered ${r.status}.`);
    return parseFiles(await r.json());
  } finally { clearTimeout(timer); }
}

const saving = new Map<string, Promise<void>>();
function save(f: PackFile): Promise<void> {
  const key = `${f.kind}/${f.name}`;
  let job = saving.get(key);
  if (!job) {
    job = write(f).finally(() => saving.delete(key));
    saving.set(key, job);
  }
  return job;
}

async function write(f: PackFile): Promise<void> {
  await FocusGuard.downloadFile(JSON.stringify({ kind: f.kind, name: f.name, sha256: f.sha256, url: new URL(f.path, PACKS_URL).toString() }));
}

/** Downloads one language or sound, by name without the extension. */
export async function downloadOne(kind: Kind, id: string): Promise<void> {
  const file = (await fetchFiles()).find((f) => f.kind === kind && f.name.replace(/\.(json|wav)$/, '') === id);
  if (!file) throw new Error('That file is not available.');
  await save(file);
  reread();
}

export async function downloadAll(kind: Kind): Promise<void> {
  try {
    for (const f of (await fetchFiles()).filter((x) => x.kind === kind)) await save(f);
  } finally { reread(); }
}

export function removeDownloads(kind: Kind): void {
  FocusGuard.removeDownloads(kind);
  reread();
}
