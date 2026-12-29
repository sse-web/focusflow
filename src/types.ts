export type Priority = 'low' | 'medium' | 'high';
export type Filter = 'today' | 'upcoming' | 'all' | 'completed';

export interface Subtask { id: string; title: string; isCompleted: boolean }
export interface Session {
  id: string;
  taskId: string | null;
  subjectTag: string | null; // kept so analytics survive a deleted task
  minutes: number;
  startedAt: number;
  isPomodoro: boolean;
  xp?: number;
  rating?: number; // 1 to 5, how focused the user felt
}
export interface Tag { name: string; color: string }
/** A flashcard. box 0 to 4 is how well it is known; due is when it should be reviewed next (epoch ms). */
export interface Card { id: string; q: string; a: string; box: number; due: number }

export interface Task {
  id: string;
  title: string;
  notes: string;
  subjectTag: string;
  priority: Priority;
  dueDate: string | null; // yyyy-mm-dd, local
  estimatedMinutes: number | null;
  estimatedPomodoros: number | null;
  loggedMinutes: number;
  completedPomodoros: number;
  subtasks: Subtask[];
  cards?: Card[];
  isCompleted: boolean;
  completedAt: number | null;
  order: number;
}
