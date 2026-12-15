import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

const pad = (n: number) => String(n).padStart(2, '0');
export const toDateStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = () => toDateStr(new Date());
export const addDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return toDateStr(d); };
export const fmtDate = (s: string) =>
  new Date(s + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

/** Today's date as a string that updates itself at midnight and when the app returns to the foreground. */
export function useToday(): string {
  const [d, setD] = useState(todayStr());
  useEffect(() => {
    const id = setInterval(() => setD(todayStr()), 30_000);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') setD(todayStr()); });
    return () => { clearInterval(id); sub.remove(); };
  }, []);
  return d;
}
