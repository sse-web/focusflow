import { downloadOne } from './plugins/downloads';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { FocusGuard } from '../modules/focus-guard';
import { useSettings, type Ambient } from './settings';
import { useTimer } from './timer';

type Player = ReturnType<typeof createAudioPlayer>;
let player: Player | null = null;
let playing: Ambient = 'off';
let resync = () => {}; // set while the sound sync is running

function stop() {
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
      // Fetch it, then start if it is still wanted. Offline, the session simply stays quiet.
      void downloadOne('sounds', which).then(() => { if (useSettings.getState().ambient === which) resync(); }).catch(() => {});
      return;
    }
    player = createAudioPlayer(source);
    player.loop = true;
    player.volume = 0.7;
    player.play();
    playing = which;
  } catch { player = null; playing = 'off'; }
}

/** Plays the chosen sound while a focus session is running and stops it on pause or finish. */
export function startSoundSync(): () => void {
  void setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true }).catch(() => {});
  let starting: ReturnType<typeof setTimeout> | null = null;
  const sync = () => {
    if (starting) { clearTimeout(starting); starting = null; }
    const amb = useSettings.getState().ambient;
    const tm = useTimer.getState();
    if (amb !== 'off' && tm.running && tm.mode === 'focus') {
      // The Shield pauses other players as a session starts, so our own sound waits until that is over.
      if (playing !== amb) starting = setTimeout(() => play(amb), 2500);
    } else stop();
  };
  resync = sync;
  sync();
  const a = useTimer.subscribe(sync);
  const b = useSettings.subscribe(sync);
  return () => { resync = () => {}; a(); b(); if (starting) clearTimeout(starting); stop(); };
}
