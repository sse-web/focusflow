import { AppState } from 'react-native';
import { io, type Socket } from 'socket.io-client';
import { presenceOf } from './presence';
import { groupChanged, post, refresh, useSocial, type Presence } from './social';
import { useTimer } from './timer';

const RAW = (process.env.EXPO_PUBLIC_SOCKET_URL || '').replace(/\/+$/, '');
export const SOCKET_URL = !RAW ? '' : RAW.endsWith('/focusflow') ? RAW : `${RAW}/focusflow`;

let socket: Socket | null = null;
let boardOpen = false;

/** Live updates only while joined and on screen. Returns the function that stops everything. */
export function startSocialSocket(): () => void {
  if (!SOCKET_URL) return () => {}; // not set up: the app keeps using HTTPS as before

  const hello = () => {
    const s = useSocial.getState();
    socket?.emit('ff:hello', { friendIds: s.friends.map((f) => f.id), groupCode: s.groupCode });
  };
  const announce = () => {
    const tm = useTimer.getState(), p = presenceOf(tm);
    socket?.emit('ff:presence', { ...p, ...(tm.over ? { endAt: tm.endAt + (43200 - tm.total) * 1000 } : {}), since: p.status === 'focusing' ? Date.now() - (tm.total - tm.left + tm.over) * 1000 : null, public: useSocial.getState().optIn });
  }

  const open = () => {
    const s = useSocial.getState();
    if (socket || !s.joined || AppState.currentState !== 'active') return;
    socket = io(SOCKET_URL, {
      path: '/socket.io', transports: ['websocket'], reconnectionDelay: 1000, reconnectionDelayMax: 30000,
      // Asked again on every (re)connect, so an expired token is replaced.
      auth: (done) => {
        post<{ token: string; id: string; name: string }>('socket-token')
          .then((r) => done({ token: r.token, userId: r.id, name: r.name }))
          .catch(() => done({}));
      },
    });
    socket.on('connect', () => { hello(); announce(); if (boardOpen) socket?.emit('ff:leaderboard:join'); });
    const s0 = socket;
    // socket.io gives up when the server itself refuses or drops a connection (e.g. expired token), so retry.
    const retry = () => { if (!s0.active) setTimeout(() => { if (socket === s0 && !s0.active) s0.connect(); }, 5000); };
    socket.on('connect_error', retry);
    socket.on('disconnect', () => { useSocial.setState({ live: {}, focusing: [], since: {} }); retry(); });
    socket.on('ff:presence', (p: Presence & { id: string }) => useSocial.setState((x) => ({ live: { ...x.live, [p.id]: { status: p.status, endAt: p.endAt } } })));
    socket.on('ff:social', () => { void refresh(); });
    socket.on('ff:group', () => groupChanged());
    socket.on('ff:leaderboard', (d: { focusing?: string[]; since?: Record<string, number> }) =>
      useSocial.setState((x) => (d?.focusing ? { focusing: d.focusing, since: d.since ?? {}, board: x.board + 1 } : { board: x.board + 1 })));
  };
  const close = () => { socket?.removeAllListeners(); socket?.disconnect(); socket = null; useSocial.setState({ live: {}, focusing: [], since: {} }); };

  const app = AppState.addEventListener('change', (st) => { if (st === 'active') open(); else close(); }); // no background socket
  const a = useSocial.subscribe((s, p) => {
    if (s.joined !== p.joined) { if (s.joined) open(); else close(); return; }
    if (s.groupCode !== p.groupCode || s.friends.map((f) => f.id).join() !== p.friends.map((f) => f.id).join()) hello();
    if (s.optIn !== p.optIn) announce();
  });
  // Only on changes of state, never on the timer's twice-a-second tick.
  const b = useTimer.subscribe((s, p) => { if (s.running !== p.running || s.mode !== p.mode || s.endAt !== p.endAt || !s.over !== !p.over) announce(); });
  const unsub = useSocial.persist.onFinishHydration(open);
  open();
  return () => { app.remove(); a(); b(); unsub(); close(); };
}

/** The leaderboard screen asks for global updates only while it is open. */
export function watchBoard(on: boolean): void {
  boardOpen = on;
  socket?.emit(on ? 'ff:leaderboard:join' : 'ff:leaderboard:leave');
}
