import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { useSettings, type Ambient } from './settings';
import { useTimer } from './timer';

// Metro bundles these files with the app, so the sounds work offline.
// @ts-ignore: require() of an asset file
const FILES: Record<Exclude<Ambient, 'off'>, number> = {
  // @ts-ignore
  rain: require('../assets/sounds/rain.wav'),
  // @ts-ignore
  white: require('../assets/sounds/white.wav'),
  // @ts-ignore
  brown: require('../assets/sounds/brown.wav'),
  // @ts-ignore
  waves: require('../assets/sounds/waves.wav'),
};

type Player = ReturnType<typeof createAudioPlayer>;
let player: Player | null = null;
let playing: Ambient = 'off';

function stop() {
  if (!player) return;
  try { player.pause(); (player as unknown as { release?: () => void }).release?.(); } catch { /* already released */ }
  player = null; playing = 'off';
}

function play(which: Exclude<Ambient, 'off'>) {
  if (playing === which && player) return;
  stop();
  try {
    player = createAudioPlayer(FILES[which]);
    player.loop = true;
    player.volume = 0.7;
    player.play();
    playing = which;
  } catch { player = null; playing = 'off'; }
}

/** Plays the chosen sound while a focus session is running and stops it on pause or finish. */
export function startSoundSync(): () => void {
  void setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true }).catch(() => {});
  const sync = () => {
    const amb = useSettings.getState().ambient;
    const tm = useTimer.getState();
    if (amb !== 'off' && tm.running && tm.mode === 'focus') play(amb); else stop();
  };
  sync();
  const a = useTimer.subscribe(sync);
  const b = useSettings.subscribe(sync);
  return () => { a(); b(); stop(); };
}
