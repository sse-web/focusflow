import { downloadOne, useDownloads } from './plugins/downloads';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { FocusGuard } from '../modules/focus-guard';
import { useSettings, type Ambient } from './settings';
import { useTimer } from './timer';

type Player = ReturnType<typeof createAudioPlayer>;
let player: Player | null = null;
let playing: Ambient = 'off';

let previewing: ReturnType<typeof setTimeout> | null = null;

/** Lets the choice be heard for a few seconds when no session is running. False if it could not be played. */
export function previewSound(which: Exclude<Ambient, 'off'>): boolean {
  const tm = useTimer.getState();
  if (tm.running && tm.mode === 'focus') return true; // the session plays it
  stop();
  play(which);
  if (!player) return false;
  previewing = setTimeout(stop, 5000);
  return true;
}

function stop() {
  if (previewing) { clearTimeout(previewing); previewing = null; }
  if (!player) return;
  try { player.pause(); (player as unknown as { release?: () => void }).release?.(); } catch { /* already released */ }
  player = null; playing = 'off';
}

function play(which: Exclude<Ambient, 'off'>) {
  if (playing === which && player) return;
  stop();
  try {
    const source = FocusGuard.soundFile(which); // "" until it has been downloaded
    if (!source) {
      // Fetch it; the subscription below starts it. Offline, the session simply stays quiet.
      void downloadOne('sounds', which).catch(() => {});
      return;
    }
    player = createAudioPlayer(source);
    player.loop = true;
    player.volume = 1; // the files are recorded quietly; the phone’s media volume sets the level
    player.play();
    playing = which;
  } catch { player = null; playing = 'off'; }
}

/** Plays the chosen sound while a focus session is running and stops it on pause or finish. */
export function startSoundSync(): () => void {
  void setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true }).catch(() => {});
  let starting: ReturnType<typeof setTimeout> | null = null;
  // The timer changes twice a second while it runs, so only act when the wanted sound changes.
  // Restarting the delay on every tick would mean the sound never starts.
  let wanted: Ambient = 'off';
  const sync = () => {
    const tm = useTimer.getState();
    const next: Ambient = tm.running && tm.mode === 'focus' ? useSettings.getState().ambient : 'off';
    if (next === wanted) return;
    wanted = next;
    if (starting) { clearTimeout(starting); starting = null; }
    stop();
    // The Shield pauses other players as a session starts, so our own sound waits until that is over.
    if (next !== 'off') starting = setTimeout(() => { starting = null; play(next); }, 2500);
  };
  // A sound that was still downloading when its turn came starts as soon as it arrives.
  const arrived = useDownloads.subscribe(() => { if (wanted !== 'off' && !starting && playing !== wanted) play(wanted); });
  sync();
  const a = useTimer.subscribe(sync);
  const b = useSettings.subscribe(sync);
  return () => { a(); b(); arrived(); if (starting) clearTimeout(starting); wanted = 'off'; stop(); };
}
