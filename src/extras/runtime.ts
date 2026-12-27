import { Vibration } from 'react-native';
import { Accelerometer } from 'expo-sensors';
import { createAudioPlayer } from 'expo-audio';
import { FocusGuard } from '../../modules/focus-guard';
import { useShield } from '../shield';
import { useTimer } from '../timer';
import { flip, type FlipState } from './logic';
import { useExtras, useOverlay } from './store';

/** Flip to focus and auto cycles, while Focus Modes is switched on. */
export function startFocusModes(): () => void {
  let sensor: { remove: () => void } | null = null;
  let state: FlipState = { wasDown: false, paused: false };
  let up: 1 | -1 | 0 = 0;
  let chain: ReturnType<typeof setTimeout> | null = null;

  const syncSensor = () => {
    const t = useTimer.getState();
    const want = useExtras.getState().modes.flip && t.mode === 'focus' && (t.running || state.paused);
    if (want && !sensor) {
      up = 0;
      Accelerometer.setUpdateInterval(500);
      sensor = Accelerometer.addListener(({ z }) => {
        if (!up) { if (Math.abs(z) > 0.3) up = z > 0 ? 1 : -1; return; } // Start was just tapped, so the screen faces the user
        const now = useTimer.getState();
        const [next, action] = flip(state, z, up, now.running, useShield.getState().strict);
        state = next;
        if (action === 'pause') { void now.pause(); Vibration.vibrate(200); }
        if (action === 'resume') void useTimer.getState().start();
        if (action === 'warn') Vibration.vibrate([0, 300, 150, 300]);
      });
    } else if (!want && sensor) {
      sensor.remove(); sensor = null; state = { wasDown: false, paused: false };
    }
  };

  const a = useTimer.subscribe((s, p) => {
    if (s.running === p.running && s.mode === p.mode) return;
    syncSensor();
    if (s.running && !p.running) useOverlay.setState({ lockHidden: false, deskHidden: false });
    // A focus session or a break ran out by itself: start the next one.
    if (p.running && !s.running && s.mode !== p.mode && p.endAt <= Date.now() + 1000 && useExtras.getState().modes.chain) {
      if (chain) clearTimeout(chain);
      chain = setTimeout(() => { if (!useTimer.getState().running) void useTimer.getState().start(); }, 3000);
    }
  });
  const b = useExtras.subscribe(syncSensor);
  syncSensor();
  return () => { a(); b(); sensor?.remove(); sensor = null; if (chain) clearTimeout(chain); };
}

export function playChime(): void {
  if (!useExtras.getState().chime) return;
  const src = FocusGuard.soundFile('chime');
  if (!src) return;
  const p = createAudioPlayer(src);
  p.play();
  setTimeout(() => p.release(), 4000);
}

let grey = false;
export function grayscale(sessionOn: boolean): void {
  const want = sessionOn && useExtras.getState().grayscale;
  if (want !== grey) { grey = want; FocusGuard.setGrayscale(want); }
}

export function startGrayscale(): () => void {
  FocusGuard.setGrayscale(false); // undo colour left grey if the app was closed mid-session
  grey = false;
  const off = useExtras.subscribe(() => { const t = useTimer.getState(); grayscale(t.running && t.mode === 'focus'); });
  return () => { off(); grayscale(false); };
}
