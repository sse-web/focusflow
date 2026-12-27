/** Rules for the study plugins. No React or native code, so the tests can run them. */
export const GAPS = [1, 3, 7, 21]; // days until the next review

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Remembered moves one step further apart; forgotten starts over tomorrow. */
export function review(box: number, remembered: boolean, today: string): { box: number; due: string } {
  const next = remembered ? Math.min(box + 1, GAPS.length - 1) : 0;
  return { box: next, due: addDays(today, GAPS[next]) };
}

/** Days in a row ending today, or yesterday if today isn't ticked yet. */
export function habitStreak(done: string[], today: string): number {
  const set = new Set(done);
  let day = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(day)) { n++; day = addDays(day, -1); }
  return n;
}

export interface Chapter { id: string; exam: string; subject: string; name: string; done: boolean; revisions: number; confidence: 0 | 1 | 2 | 3 }
export const progress = (c: Chapter[]) => (c.length ? c.filter((x) => x.done).length / c.length : 0);
export const isWeak = (c: Chapter) => c.confidence === 1;

export const STARTER: Record<string, Record<string, string[]>> = {
  JEE: {
    Physics: ['Units and Measurements', 'Kinematics', 'Laws of Motion', 'Work, Energy and Power', 'Rotational Motion', 'Gravitation', 'Thermodynamics', 'Oscillations and Waves', 'Electrostatics', 'Current Electricity', 'Magnetism', 'Electromagnetic Induction', 'Optics', 'Modern Physics'],
    Chemistry: ['Mole Concept', 'Atomic Structure', 'Chemical Bonding', 'Thermodynamics', 'Equilibrium', 'Redox and Electrochemistry', 'Chemical Kinetics', 'p-Block', 'd- and f-Block', 'Coordination Compounds', 'General Organic Chemistry', 'Hydrocarbons', 'Haloalkanes and Haloarenes', 'Aldehydes and Ketones', 'Amines', 'Biomolecules'],
    Maths: ['Sets and Functions', 'Complex Numbers', 'Quadratic Equations', 'Matrices and Determinants', 'Permutations and Combinations', 'Binomial Theorem', 'Sequences and Series', 'Limits and Continuity', 'Differentiation', 'Integration', 'Differential Equations', 'Straight Lines and Circles', 'Conic Sections', 'Vectors and 3D', 'Probability and Statistics', 'Trigonometry'],
  },
  NEET: {
    Biology: ['The Living World', 'Cell Structure', 'Cell Cycle', 'Plant Physiology', 'Human Physiology', 'Reproduction', 'Genetics', 'Evolution', 'Human Health and Disease', 'Biotechnology', 'Ecology'],
    Physics: ['Mechanics', 'Thermodynamics', 'Electrostatics and Current', 'Magnetism and EMI', 'Optics', 'Modern Physics'],
    Chemistry: ['Physical Chemistry', 'Inorganic Chemistry', 'Organic Chemistry'],
  },
};

export interface FlipState { wasDown: boolean; paused: boolean }
export type FlipAction = 'pause' | 'resume' | 'warn' | null;

/**
 * Flip-to-focus. `up` is the sign of the sensor's z axis while the screen faced the user, so the rule
 * doesn't depend on which way a phone reports it. Strict sessions warn instead of pausing.
 */
export function flip(s: FlipState, z: number, up: 1 | -1, running: boolean, strict: boolean): [FlipState, FlipAction] {
  const down = z * up < -0.8, lifted = z * up > -0.5;
  if (down) return s.paused ? [{ wasDown: true, paused: false }, 'resume'] : [{ ...s, wasDown: true }, null];
  if (lifted && s.wasDown && running) return strict ? [{ wasDown: false, paused: false }, 'warn'] : [{ wasDown: false, paused: true }, 'pause'];
  return [s, null];
}

const cell = (v: unknown) => {
  let s = String(v ?? '');
  if (/^[=+\-@]/.test(s)) s = `'${s}`; // a spreadsheet must not run a title as a formula
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const csv = (rows: unknown[][]) => rows.map((r) => r.map(cell).join(',')).join('\n') + '\n';
