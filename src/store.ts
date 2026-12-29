import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Filter, Session, Tag, Task } from './types';
import { addDays, todayStr } from './util/date';

export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

const DEFAULT_TAGS: Tag[] = [
  { name: 'General', color: '#6B7280' }, { name: 'Math', color: '#4F46E5' },
  { name: 'Physics', color: '#0891B2' }, { name: 'Coding', color: '#059669' },
];

export const newTask = (o: Partial<Task> = {}): Task => ({
  id: uid(), title: '', notes: '', subjectTag: 'General', priority: 'medium', dueDate: null,
  estimatedMinutes: null, estimatedPomodoros: null, loggedMinutes: 0, completedPomodoros: 0,
  subtasks: [], isCompleted: false, completedAt: null, order: 0, ...o,
});

const nextOrder = (tasks: Task[]) => tasks.reduce((m, t) => Math.max(m, t.order), 0) + 1;

interface State {
  tasks: Task[];
  tags: Tag[];
  sessions: Session[];
  filter: Filter;
  tag: string | null;
  activeTaskId: string | null;
  lastDeleted: { task: Task; index: number } | null;
  setFilter: (f: Filter) => void;
  setTag: (t: string | null) => void;
  setActive: (id: string | null) => void;
  quickAdd: (title: string) => void;
  saveTask: (t: Task, isNew: boolean) => void;
  toggleDone: (id: string) => void;
  toggleSub: (id: string, subId: string) => void;
  remove: (id: string) => void;
  undoRemove: () => void;
  swapOrder: (a: string, b: string) => void;
  addTag: (t: Tag) => void;
  logSession: (minutes: number, pomodoro: boolean, lockedOpens?: number) => void;
  rateSession: (id: string, rating: number) => void;
  setNotes: (id: string, notes: string) => void;
  addCard: (id: string, q: string, a: string) => void;
  removeCard: (id: string, cardId: string) => void;
  gradeCard: (id: string, cardId: string, knew: boolean) => void;
}

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      tasks: [], tags: DEFAULT_TAGS, sessions: [], filter: 'today', tag: null, activeTaskId: null, lastDeleted: null,
      setFilter: (filter) => set({ filter }),
      setTag: (tag) => set({ tag }),
      setActive: (activeTaskId) => set({ activeTaskId }),

      quickAdd: (title) => {
        const name = title.trim();
        if (!name) return;
        const { filter, tag, tasks } = get();
        const dueDate = filter === 'today' ? todayStr() : filter === 'upcoming' ? addDays(1) : null;
        set({ tasks: [...tasks, newTask({ title: name, subjectTag: tag ?? 'General', dueDate, order: nextOrder(tasks) })] });
      },

      saveTask: (t, isNew) =>
        set((s) => ({
          tasks: isNew ? [...s.tasks, { ...t, order: nextOrder(s.tasks) }] : s.tasks.map((x) => (x.id === t.id ? t : x)),
        })),

      toggleDone: (id) =>
        set((s) => ({
          tasks: s.tasks.map((t) => {
            if (t.id !== id) return t;
            const done = !t.isCompleted;
            return {
              ...t, isCompleted: done, completedAt: done ? Date.now() : null,
              subtasks: done ? t.subtasks.map((x) => ({ ...x, isCompleted: true })) : t.subtasks,
            };
          }),
        })),

      toggleSub: (id, subId) =>
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id !== id ? t : { ...t, subtasks: t.subtasks.map((x) => (x.id === subId ? { ...x, isCompleted: !x.isCompleted } : x)) }),
        })),

      remove: (id) =>
        set((s) => {
          const index = s.tasks.findIndex((t) => t.id === id);
          if (index < 0) return s;
          return {
            tasks: s.tasks.filter((t) => t.id !== id),
            lastDeleted: { task: s.tasks[index], index },
            activeTaskId: s.activeTaskId === id ? null : s.activeTaskId, // deleting the task the timer is linked to
          };
        }),

      undoRemove: () =>
        set((s) => {
          if (!s.lastDeleted) return s;
          const tasks = [...s.tasks];
          tasks.splice(Math.min(s.lastDeleted.index, tasks.length), 0, s.lastDeleted.task);
          return { tasks, lastDeleted: null };
        }),

      swapOrder: (a, b) =>
        set((s) => {
          const ta = s.tasks.find((t) => t.id === a), tb = s.tasks.find((t) => t.id === b);
          if (!ta || !tb) return s;
          return { tasks: s.tasks.map((t) => (t.id === a ? { ...t, order: tb.order } : t.id === b ? { ...t, order: ta.order } : t)) };
        }),

      // Adds the time to the active task (if it still exists) and records the session.
      logSession: (minutes, pomodoro, lockedOpens = 0) =>
        set((s) => {
          const t = s.tasks.find((x) => x.id === s.activeTaskId);
          const session: Session = { id: uid(), taskId: t?.id ?? null, subjectTag: t?.subjectTag ?? null, minutes, startedAt: Date.now() - minutes * 60000, isPomodoro: pomodoro, xp: Math.max(0, minutes * (pomodoro ? 2 : 1) - 10 * Math.min(lockedOpens, minutes)) };
          return {
            sessions: [...s.sessions, session],
            tasks: t ? s.tasks.map((x) => (x.id === t.id ? { ...x, loggedMinutes: x.loggedMinutes + minutes, completedPomodoros: x.completedPomodoros + (pomodoro ? 1 : 0) } : x)) : s.tasks,
          };
        }),

      rateSession: (id, rating) => set((s) => ({ sessions: s.sessions.map((x) => (x.id === id ? { ...x, rating } : x)) })),

      setNotes: (id, notes) => set((s) => ({ tasks: s.tasks.map((x) => (x.id === id ? { ...x, notes } : x)) })),
      addCard: (id, q, a) => set((s) => ({
        tasks: s.tasks.map((x) => (x.id === id && q.trim() && a.trim() ? { ...x, cards: [...(x.cards ?? []), { id: uid(), q: q.trim(), a: a.trim(), box: 0, due: Date.now() }] } : x)),
      })),
      removeCard: (id, cardId) => set((s) => ({ tasks: s.tasks.map((x) => (x.id === id ? { ...x, cards: (x.cards ?? []).filter((c) => c.id !== cardId) } : x)) })),
      // Simple spaced repetition: a known card comes back after 1, 3, 7, then 14 days; a missed card comes back now.
      gradeCard: (id, cardId, knew) => set((s) => ({
        tasks: s.tasks.map((x) => (x.id !== id ? x : {
          ...x,
          cards: (x.cards ?? []).map((c) => {
            if (c.id !== cardId) return c;
            const box = knew ? Math.min(4, c.box + 1) : 0;
            return { ...c, box, due: Date.now() + [0, 1, 3, 7, 14][box] * 86400000 };
          }),
        })),
      })),

      addTag: (t) => set((s) => (s.tags.some((x) => x.name.toLowerCase() === t.name.toLowerCase()) ? s : { tags: [...s.tags, t] })),
    }),
    {
      name: 'focusflow-store',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ tasks: s.tasks, tags: s.tags, sessions: s.sessions, activeTaskId: s.activeTaskId }),
    }
  )
);

export function visibleTasks(tasks: Task[], filter: Filter, tag: string | null, today: string): Task[] {
  const a = tasks.filter((t) => !tag || t.subjectTag === tag);
  if (filter === 'completed') return a.filter((t) => t.isCompleted).sort((x, y) => (y.completedAt ?? 0) - (x.completedAt ?? 0));
  const open = a.filter((t) => !t.isCompleted);
  const f =
    filter === 'today' ? open.filter((t) => !!t.dueDate && t.dueDate <= today)
    : filter === 'upcoming' ? open.filter((t) => !!t.dueDate && t.dueDate > today)
    : open;
  return [...f].sort((x, y) => x.order - y.order);
}
