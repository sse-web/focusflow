/** Compares "3.5.0" style versions. Positive when a is newer than b. */
export function compareSemver(a: string, b: string): number {
  const x = a.split(/[.+-]/), y = b.split(/[.+-]/);
  for (let i = 0; i < 3; i++) {
    const d = (parseInt(x[i] ?? '0', 10) || 0) - (parseInt(y[i] ?? '0', 10) || 0);
    if (d) return d;
  }
  return 0;
}
