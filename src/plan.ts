import type { Session } from './types';
import { sessionDay } from './stats';
import { toDateStr } from './util/date';

/**
 * dailyMin is how long the student wants to study this subject every day. targetMin is the total (dailyMin times the days from when
 * the exam was added to the exam). Exams made before daily targets existed have no dailyMin, so their plan is spread over the days left.
 */
export interface Exam { id: string; name: string; subject: string; date: string; targetMin: number; createdAt: number; dailyMin?: number }

const at = (day: string) => new Date(day + 'T00:00:00');
export const daysBetween = (a: string, b: string) => Math.round((at(b).getTime() - at(a).getTime()) / 86400000);
export const addDaysTo = (day: string, n: number) => { const d = at(day); d.setDate(d.getDate() + n); return toDateStr(d); };
/** The Monday of the week containing this day. */
export const mondayOf = (day: string) => addDaysTo(day, -((at(day).getDay() + 6) % 7));

export interface ExamPlan {
  daysLeft: number;      // days until the exam (0 = today)
  target: number;        // total minutes to study for this exam
  done: number;          // focus minutes on this subject since the exam was added
  remaining: number;
  perDay: number;        // minutes to study each day
  todayDone: number;
  todayLeft: number;
  streak: number;        // days in a row the daily goal was met (only for exams with a daily target)
  status: 'done' | 'ontrack' | 'behind' | 'today' | 'past';
}

/**
 * With a daily target (dailyMin), each day's goal is that many minutes, and the total is dailyMin times the days from when the exam was
 * added to the exam day. Without one (older exams), the minutes still needed are spread over the days left. The old formula works
 * from the minutes done before today, so the daily number does not shrink while you study and today's bar can fill up.
 */
export function examPlan(exam: Exam, sessions: Session[], today: string): ExamPlan {
  const since = new Date(exam.createdAt).setHours(0, 0, 0, 0);
  const mine = sessions.filter((s) => s.subjectTag === exam.subject && s.startedAt >= since);
  const done = mine.reduce((a, s) => a + s.minutes, 0);
  const byDay = new Map<string, number>();
  mine.forEach((s) => { const d = sessionDay(s); byDay.set(d, (byDay.get(d) ?? 0) + s.minutes); });
  const todayDone = byDay.get(today) ?? 0;
  const daysLeft = daysBetween(today, exam.date);
  const startDay = toDateStr(new Date(exam.createdAt));
  const totalDays = Math.max(1, daysBetween(startDay, exam.date));
  const elapsed = Math.min(totalDays, Math.max(0, daysBetween(startDay, today)));
  const daily = exam.dailyMin && exam.dailyMin > 0 ? exam.dailyMin : 0;

  const target = daily ? daily * totalDays : exam.targetMin;
  const studyDays = Math.max(1, daysLeft);
  const perDay = daily || Math.ceil(Math.max(0, exam.targetMin - (done - todayDone)) / studyDays);
  const todayLeft = Math.max(0, perDay - todayDone);

  let streak = 0;
  if (daily) {
    let d = todayDone >= daily ? today : addDaysTo(today, -1);
    while (d >= startDay && (byDay.get(d) ?? 0) >= daily && streak < 365) { streak++; d = addDaysTo(d, -1); }
  }

  const expected = (target * elapsed) / totalDays;
  const status: ExamPlan['status'] = daysLeft < 0 ? 'past' : done >= target ? 'done' : daysLeft === 0 ? 'today' : done < expected * 0.8 ? 'behind' : 'ontrack';
  return { daysLeft, target, done, remaining: Math.max(0, target - done), perDay, todayDone, todayLeft, streak, status };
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
