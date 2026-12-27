/** Checks and merges for downloaded packs. No React or native code, so the tests can run it. */
export interface Pack {
  id: string; type: 'study' | 'theme' | 'cards'; name: string;
  keywords?: string[]; channels?: string[];
  colors?: string[]; accent?: string;
  cards?: { q: string; a: string }[];
}

const words = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x.trim() && x.length <= 60).slice(0, 50) : []);
const hex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);

/** Keeps only well-formed entries: the list comes from the network. */
export function parseIndex(body: unknown): Pack[] {
  const list = (body as { packs?: unknown })?.packs;
  if (!Array.isArray(list)) return [];
  const out: Pack[] = [];
  for (const p of list as Pack[]) {
    if (!p || typeof p.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(p.id) || typeof p.name !== 'string') continue;
    if (p.type === 'study') out.push({ id: p.id, type: p.type, name: p.name, keywords: words(p.keywords), channels: words(p.channels) });
    else if (p.type === 'cards' && Array.isArray(p.cards)) out.push({ id: p.id, type: p.type, name: p.name, cards: p.cards.filter((c) => !!c && typeof c.q === 'string' && typeof c.a === 'string' && c.q.length <= 300 && c.a.length <= 500).slice(0, 200) });
    else if (p.type === 'theme' && Array.isArray(p.colors) && p.colors.length === 3 && p.colors.every(hex) && hex(p.accent)) out.push({ id: p.id, type: p.type, name: p.name, colors: p.colors, accent: p.accent });
  }
  return out;
}

/** Adds words the list doesn't have yet. `added` is what removing the pack should take away again. */
export function addWords(have: string[], more: string[]): { next: string[]; added: string[] } {
  const seen = new Set(have.map((x) => x.toLowerCase()));
  const added = more.filter((x) => !seen.has(x.toLowerCase()) && !!seen.add(x.toLowerCase()));
  return { next: [...have, ...added], added };
}
