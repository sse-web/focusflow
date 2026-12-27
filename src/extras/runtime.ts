import { Vibration } from 'react-native';
import { Accelerometer } from 'expo-sensors';
import { createAudioPlayer } from 'expo-audio';
import { FocusGuard } from '../../modules/focus-guard';
import { isBuiltinOn } from '../plugins/useBuiltin';
import { useShield } from '../shield';
import { useTimer } from '../timer';
import { flip, type FlipState } from './logic';
import { useExtras } from './store';

/** The parts of the plugins that act while a session runs. Returns the function that stops them. */
export function startExtras(): () => void {
  let sensor: { remove: () => void } | null = null;
  let state: FlipState = { wasDown: false, paused: false };
  let up: 1 | -1 | 0 = 0;
  let chainTimer: ReturnType<typeof setTimeout> | null = null;
  let gray = false;

  const wantsSensor = () => {
    const t = useTimer.getState();
    return isBuiltinOn('focusmodes') && useExtras.getState().modes.flip && t.mode === 'focus' && (t.running || state.paused);
  };
  const syncSensor = () => {
    if (wantsSensor() && !sensor) {
      up = 0;
      Accelerometer.setUpdateInterval(500);
      sensor = Accelerometer.addListener(({ z }) => {
        if (!up) { if (Math.abs(z) > 0.3) up = z > 0 ? 1 : -1; return; } // Start was just tapped, so the screen faces the user
        const t = useTimer.getState();
        const [next, action] = flip(state, z, up, t.running, useShield.getState().strict);
        state = next;
        if (action === 'pause') { void t.pause(); Vibration.vibrate(200); }
        if (action === 'resume') void useTimer.getState().start();
        if (action === 'warn') Vibration.vibrate([0, 300, 150, 300]);
      });
    } else if (!wantsSensor() && sensor) {
      sensor.remove(); sensor = null; state = { wasDown: false, paused: false };
    }
  };

  const syncGray = () => {
    const t = useTimer.getState();
    const want = isBuiltinOn('grayscale') && useExtras.getState().grayscale && t.running && t.mode === 'focus';
    if (want !== gray) { gray = want; FocusGuard.setGrayscale(want); }
  };

  const playChime = () => {
    const src = FocusGuard.soundFile('chime');
    if (!src) return;
    const p = createAudioPlayer(src);
    p.play();
    setTimeout(() => p.release(), 4000);
  };

  const a = useTimer.subscribe((s, p) => {
    if (s.running !== p.running || s.mode !== p.mode) { syncSensor(); syncGray(); }
    // A session ran out by itself (not paused or reset).
    const finished = p.running && !s.running && s.mode !== p.mode && p.endAt <= Date.now() + 1000;
    if (!finished) return;
    if (useExtras.getState().chime) playChime();
    if (isBuiltinOn('focusmodes') && useExtras.getState().modes.chain) {
      if (chainTimer) clearTimeout(chainTimer);
      chainTimer = setTimeout(() => { if (!useTimer.getState().running) void useTimer.getState().start(); }, 3000);
    }
  });
  const b = useExtras.subscribe(() => { syncSensor(); syncGray(); });
  if (!useTimer.getState().running) FocusGuard.setGrayscale(false); // undo colour left grey if the app was closed mid-session
  syncSensor(); syncGray();
  return () => { a(); b(); sensor?.remove(); sensor = null; if (chainTimer) clearTimeout(chainTimer); if (gray) FocusGuard.setGrayscale(false); };
}
