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
}
export interface Tag { name: string; color: string }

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
  isCompleted: boolean;
  completedAt: number | null;
  order: number;
}
