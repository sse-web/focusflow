import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { fmtMin } from '../report';
import { myStats, post, setLeaderboardOptIn, useSocial } from '../social';
import { watchBoard } from '../socialSocket';
import { R, useTheme } from '../theme';
import { tierOf } from '../badges';
import Badge from './Badge';
import FullSheet from './FullSheet';
import ProfileSheet, { type ProfileTarget } from './ProfileSheet';
import Segmented from './Segmented';

interface Row { rank: number; k: string; name: string; value: number; streak: number; level: number; me: boolean }
type Scope = 'friends' | 'global';
type Period = 'today' | 'week' | 'streak';
const MEDALS = ['#D4A017', '#9AA4B2', '#B7773B'];

/** Friends and global rankings for today, this week, or streak. */
export default function LeaderboardSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const [scope, setScope] = useState<Scope>('friends');
  const [period, setPeriod] = useState<Period>('today');
  const [data, setData] = useState<{ top: Row[]; me: Row | null; everyone?: { min: number; people: number } } | null>(null);
  const [error, setError] = useState('');
  const [viewing, setViewing] = useState<ProfileTarget | 'me' | null>(null);
  const optIn = useSocial((s) => s.optIn);
  const board = useSocial((s) => s.board);
  const focusing = useSocial((s) => s.focusing);
  const since = useSocial((s) => s.since);
  const [, setNow] = useState(0);
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  const liveTime = (min: number, from: number) => {
    const sec = min * 60 + Math.max(0, Math.floor((Date.now() - from) / 1000));
    return `${Math.floor(sec / 3600)}h ${Math.floor(sec / 60) % 60}m ${sec % 60}s`;
  };

  const load = useCallback(() => {
    const m = myStats();
    post<{ top: Row[]; me: Row | null; everyone?: { min: number; people: number } }>('leaderboard', { scope, period, day: m.day, week: m.week })
      .then((r) => { setData(r); setError(''); }).catch((e) => setError((e as Error).message));
  }, [scope, period]);
  useEffect(() => { setData(null); load(); }, [load]);
  useEffect(() => { if (board) load(); }, [board]);
  useEffect(() => { watchBoard(true); return () => watchBoard(false); }, []);

  const value = (r: Row) => (period === 'streak' ? `${r.value} days` : fmtMin(r.value));
  const options = (r: Row) => {
    if (scope !== 'global' || r.me) return;
    Alert.alert(r.name, 'Report this name or behaviour?', [{ text: 'Cancel', style: 'cancel' },
      { text: 'Report', style: 'destructive', onPress: () => { void post('report', { k: r.k, reason: 'Leaderboard' }).then(load).catch(() => {}); } }]);
  };
  const row = (r: Row, sticky = false) => (
    <Pressable key={r.k + (sticky ? 's' : '')} onPress={() => setViewing(r.me ? 'me' : { k: r.k, fallbackName: r.name })} onLongPress={() => options(r)}
      style={[styles.row, { backgroundColor: t.card, borderColor: r.me ? t.primary : t.border }]}>
      <Text style={{ color: t.muted, width: 34, fontWeight: '700' }}>{r.rank}</Text>
      <Badge svg={tierOf(r.level).svg} size={38} />
      <View style={{ flex: 1, marginLeft: 8 }}>
        <Text style={{ color: t.text, fontWeight: '700' }} numberOfLines={1}>{focusing.includes(r.k) ? <Text style={{ color: t.ok }}>● </Text> : null}{r.name}{r.me ? ' (you)' : ''}</Text>
        <Text style={{ color: t.muted, fontSize: 12 }}>{tierOf(r.level).title} · Lv. {r.level} · {r.streak}-day streak{focusing.includes(r.k) ? ' · Focusing' : ''}</Text>
      </View>
      <Text style={{ color: t.primary, fontWeight: '700' }}>{since[r.k] && period === 'today' ? liveTime(r.value, since[r.k]) : value(r)}</Text>
    </Pressable>
  );
  const top = data?.top ?? [];
  const liveSec = (Object.values(since) as number[]).reduce((a: number, from: number) => a + Math.max(0, Math.floor((Date.now() - from) / 1000)), 0);
  const allSec = (data?.everyone?.min ?? 0) * 60 + liveSec;
  const sticky = data?.me && data.me.rank > 8 ? data.me : null;

  return (
    <FullSheet title="Leaderboard" onClose={onClose}>
      <Segmented items={[{ key: 'friends', label: 'Friends' }, { key: 'global', label: 'Global' }]} value={scope} onChange={setScope} />
      <View style={{ height: 8 }} />
      {data?.everyone ? (
        <View style={{ alignItems: 'center', padding: 14, marginBottom: 8, borderRadius: 18, borderWidth: 1, borderColor: t.border, backgroundColor: t.card }}>
          <Text style={{ color: t.muted, fontSize: 12 }}>Everyone today · {Object.keys(since).length} focusing now</Text>
          <Text style={{ color: t.text, fontSize: 24, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
            {Math.floor(allSec / 3600)}h {Math.floor(allSec / 60) % 60}m {allSec % 60}s
          </Text>
        </View>
      ) : null}
      <Segmented items={[{ key: 'today', label: 'Today' }, { key: 'week', label: 'This week' }, { key: 'streak', label: 'Streak' }]} value={period} onChange={setPeriod} />
      {sticky ? <><Text style={[styles.note, { color: t.muted }]}>YOUR RANK</Text>{row(sticky, true)}</> : null}
      {!data && !error ? <ActivityIndicator color={t.primary} style={{ marginTop: 30 }} /> : null}
      {error ? <Text style={{ color: t.danger, marginTop: 14 }}>{error}</Text> : null}
      {top.length ? (
        <View style={styles.podium}>
          {[1, 0, 2].map((i) => top[i] ? (
            <View key={i} style={[styles.step, { backgroundColor: t.card, borderColor: MEDALS[i], marginTop: i === 0 ? 0 : 18 }]}>
              <Text style={{ color: MEDALS[i], fontSize: 22, fontWeight: '800' }}>{i + 1}</Text>
              <Badge svg={tierOf(top[i].level).svg} size={50} />
              <Text style={{ color: t.text, fontWeight: '700' }} numberOfLines={1}>{top[i].name}</Text>
              <Text style={{ color: t.muted, fontSize: 12.5 }}>{since[top[i].k] && period === 'today' ? liveTime(top[i].value, since[top[i].k]) : value(top[i])}</Text>
            </View>
          ) : <View key={i} style={{ flex: 1 }} />)}
        </View>
      ) : null}
      {top.map((r) => row(r))}
      {data && !top.length ? <Text style={{ color: t.muted, marginTop: 20 }}>No focus time here yet. Finish a session to appear.</Text> : null}
      <View style={styles.toggle}>
        <Text style={{ color: t.text, flex: 1 }}>Show me on Global Leaderboard</Text>
        <Switch value={optIn} onValueChange={(v) => { void setLeaderboardOptIn(v); }} trackColor={{ true: t.primary }} />
      </View>
      <Text style={{ color: t.muted, fontSize: 12.5 }}>Tap anyone to view their profile. Hold a name to report it.</Text>
      {viewing ? <ProfileSheet target={viewing === 'me' ? undefined : viewing} onClose={() => setViewing(null)} /> : null}
    </FullSheet>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginTop: 14, marginBottom: 6 },
  podium: { flexDirection: 'row', gap: 8, marginVertical: 14 },
  step: { flex: 1, alignItems: 'center', borderWidth: 2, borderRadius: R.card, padding: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 16, padding: 12, marginBottom: 8 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18, marginBottom: 6 },
});
