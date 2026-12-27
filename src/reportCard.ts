/** Everything written on the shared picture. Pure, so the tests can check it. */
export interface CardInput {
  range: string;
  minutes: number; prevMinutes: number; sessions: number; tasksDone: number; streak: number; blocked: number;
  days: { label: string; minutes: number }[];
  subjects: { name: string; minutes: number; color: string }[];
}

export function cardData(r: CardInput, words: Record<string, string>, colors: Record<string, string>, fmt: (m: number) => string): string {
  const maxDay = Math.max(1, ...r.days.map((d) => d.minutes));
  const maxSub = Math.max(1, ...r.subjects.map((s) => s.minutes));
  const pct = r.prevMinutes > 0 ? Math.round(((r.minutes - r.prevMinutes) / r.prevMinutes) * 100) : null;
  return JSON.stringify({
    title: words.title, range: r.range, totalLabel: words.totalLabel, total: fmt(r.minutes), subjectsTitle: words.subjects,
    delta: pct === null ? '' : `${pct >= 0 ? '+' : ''}${pct}% ${words.vs}`,
    days: r.days.map((d) => ({ label: d.label.slice(0, 2), frac: d.minutes / maxDay })),
    stats: [[r.sessions, words.sessions], [r.tasksDone, words.tasks], [r.streak, words.streak], [r.blocked, words.blocked]].map(([v, label]) => ({ value: String(v), label })),
    subjects: r.subjects.slice(0, 4).map((s) => ({ name: s.name, time: fmt(s.minutes), frac: s.minutes / maxSub, color: s.color })),
    colors,
  });
}
