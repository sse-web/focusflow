import type { Session } from './types';
import { sessionDay } from './stats';
import { toDateStr } from './util/date';

export interface Exam { id: string; name: string; subject: string; date: string; targetMin: number; createdAt: number }

const at = (day: string) => new Date(day + 'T00:00:00');
export const daysBetween = (a: string, b: string) => Math.round((at(b).getTime() - at(a).getTime()) / 86400000);
export const addDaysTo = (day: string, n: number) => { const d = at(day); d.setDate(d.getDate() + n); return toDateStr(d); };
/** The Monday of the week containing this day. */
export const mondayOf = (day: string) => addDaysTo(day, -((at(day).getDay() + 6) % 7));

export interface ExamPlan {
  daysLeft: number;      // days until the exam (0 = today)
  done: number;          // focus minutes on this subject since the exam was added
  remaining: number;
  perDay: number;        // minutes to study each day from now to the exam
  todayDone: number;
  todayLeft: number;
  status: 'done' | 'ontrack' | 'behind' | 'today' | 'past';
}

/**
 * The plan spreads the minutes still needed over the days left. The daily target is worked out from the
 * minutes done before today, so it doesn't shrink while you study and today's bar can fill up.
 */
export function examPlan(exam: Exam, sessions: Session[], today: string): ExamPlan {
  const since = new Date(exam.createdAt).setHours(0, 0, 0, 0);
  const mine = sessions.filter((s) => s.subjectTag === exam.subject && s.startedAt >= since);
  const done = mine.reduce((a, s) => a + s.minutes, 0);
  const todayDone = mine.filter((s) => sessionDay(s) === today).reduce((a, s) => a + s.minutes, 0);
  const daysLeft = daysBetween(today, exam.date);
  const remaining = Math.max(0, exam.targetMin - done);
  const studyDays = Math.max(1, daysLeft);
  const perDay = Math.ceil(Math.max(0, exam.targetMin - (done - todayDone)) / studyDays);
  const todayLeft = Math.max(0, perDay - todayDone);

  const totalDays = Math.max(1, daysBetween(toDateStr(new Date(exam.createdAt)), exam.date));
  const elapsed = Math.min(totalDays, Math.max(0, daysBetween(toDateStr(new Date(exam.createdAt)), today)));
  const expected = (exam.targetMin * elapsed) / totalDays;
  const status: ExamPlan['status'] = daysLeft < 0 ? 'past' : done >= exam.targetMin ? 'done' : daysLeft === 0 ? 'today' : done < expected * 0.8 ? 'behind' : 'ontrack';
  return { daysLeft, done, remaining, perDay, todayDone, todayLeft, status };
}

/** Focus minutes per subject from Monday of this week up to today. */
export function weekMinutesBySubject(sessions: Session[], today: string): Record<string, number> {
  const from = mondayOf(today);
  const out: Record<string, number> = {};
  sessions.forEach((s) => {
    const d = sessionDay(s);
    if (d >= from && d <= today) out[s.subjectTag ?? 'No task'] = (out[s.subjectTag ?? 'No task'] ?? 0) + s.minutes;
  });
  return out;
}
