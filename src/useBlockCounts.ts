import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { FocusGuard } from '../modules/focus-guard';

/** How many times the block screen appeared, per day (yyyy-mm-dd), as counted by the native guard. */
export function useBlockCounts(): Record<string, number> {
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    const load = () => {
      const next = FocusGuard.getBlockCounts();
      setCounts((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    };
    load();
    const id = setInterval(load, 5000);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') load(); });
    return () => { clearInterval(id); sub.remove(); };
  }, []);
  return counts;
}
