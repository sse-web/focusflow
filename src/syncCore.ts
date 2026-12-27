/**
 * The pure part of cloud sync: noticing which records changed, and deciding whose version wins.
 * A record is one task, session, tag, exam, goal or the preferences. "Newest edit wins" is decided per record.
 */
export interface Rec { k: string; v: unknown; u: number } // key, value (null = deleted), updated-at in ms
export interface SyncState {
  hashes: Record<string, string>; // key -> fingerprint of the value we last saw (TOMB when deleted)
  stamps: Record<string, number>; // key -> when it last changed (local edit time, or the winning remote time)
  pushed: Record<string, number>; // key -> the stamp the server already has
}
export const TOMB = 'deleted';

/** JSON with sorted keys, so the same data always gives the same text. */
export function canon(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null';
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  const o = v as Record<string, unknown>;
  return '{' + Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + canon(o[k])).join(',') + '}';
}

/** A 53-bit fingerprint (cyrb53). Good enough to notice an edit without storing a second copy of the data. */
export function hash(s: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** Compares the current records with what we saw before. New or changed records get a fresh stamp; vanished ones become deletions. */
export function detect(current: Record<string, string>, st: SyncState, now: number): SyncState {
  const hashes = { ...st.hashes }, stamps = { ...st.stamps };
  for (const [k, json] of Object.entries(current)) {
    const h = hash(json);
    if (hashes[k] !== h) { hashes[k] = h; stamps[k] = now; }
  }
  for (const k of Object.keys(hashes)) {
    if (!(k in current) && hashes[k] !== TOMB) { hashes[k] = TOMB; stamps[k] = now; }
  }
  return { hashes, stamps, pushed: { ...st.pushed } };
}

/** Records changed since the server last got them. */
export const dirtyKeys = (st: SyncState): string[] => Object.keys(st.stamps).filter((k) => st.stamps[k] > (st.pushed[k] ?? 0));

/** Does the server's version beat ours? On a phone's very first sync the server always wins, so fresh defaults can't overwrite real data. */
export const accepts = (rec: Rec, st: SyncState, first: boolean): boolean => first || rec.u > (st.stamps[rec.k] ?? 0);

/** After applying a remote record, remember it as already known and already on the server. */
export function adopt(st: SyncState, rec: Rec, currentJson: string | undefined): void {
  st.hashes[rec.k] = currentJson === undefined ? TOMB : hash(currentJson);
  st.stamps[rec.k] = rec.u;
  st.pushed[rec.k] = rec.u;
}
