export type ReleaseType = 'major' | 'minor' | 'patch';

/** 3.x → 4.0 is major, 3.5 → 3.6 is minor, 3.6.0 → 3.6.1 is a small fix. */
export function releaseType(from: string, to: string): ReleaseType {
  const [a, b] = [from, to].map((v) => v.split(/[.+-]/).map((n) => parseInt(n, 10) || 0));
  return a[0] !== b[0] ? 'major' : (a[1] ?? 0) !== (b[1] ?? 0) ? 'minor' : 'patch';
}

/** Compares "3.5.0" style versions. Positive when a is newer than b. */
export function compareSemver(a: string, b: string): number {
  const x = a.split(/[.+-]/), y = b.split(/[.+-]/);
  for (let i = 0; i < 3; i++) {
    const d = (parseInt(x[i] ?? '0', 10) || 0) - (parseInt(y[i] ?? '0', 10) || 0);
    if (d) return d;
  }
  return 0;
}
