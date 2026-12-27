import { useEffect } from 'react';
import { isFull } from '../edition';
import { isEnabled } from '../plugins/enabled';
import { createLifecycle } from '../plugins/engine';
import { EXTENSIONS } from '../plugins/extensions';
import { useSettings } from '../settings';
import { useShield } from '../shield';
import { useSocial } from '../social';
import { useStudy } from '../study';
import { useTimer } from '../timer';

/** Mounted once. Starts and stops each plugin's background work as it is switched on and off. */
export default function PluginLifecycleHost() {
  useEffect(() => {
    const life = createLifecycle(EXTENSIONS, isFull, () => useShield.getState().strict, (id, e) => console.warn(`Plugin ${id}`, e));
    const focusing = () => { const t = useTimer.getState(); return t.running && t.mode === 'focus'; };
    const sync = () => life.sync(isEnabled);
    sync();
    life.session(focusing());
    const subs = [useSettings.subscribe(sync), useShield.subscribe(sync), useStudy.subscribe(sync), useSocial.subscribe(sync),
      useTimer.subscribe((s, p) => {
        const now = s.running && s.mode === 'focus';
        // Finished by itself, as opposed to paused or reset.
        life.session(now, !now && p.running && s.mode !== p.mode && p.endAt <= Date.now() + 1000);
      })];
    const later = [useSettings, useShield, useStudy, useSocial].map((st) => st.persist.onFinishHydration(sync));
    const apks = setInterval(sync, 3000); // a companion app may have been installed or removed
    return () => { clearInterval(apks); [...subs, ...later].forEach((u) => u()); life.stop(); };
  }, []);
  return null;
}
