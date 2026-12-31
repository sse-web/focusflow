import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useT } from '../i18n';
import { useShield } from '../shield';
import { useStore } from '../store';
import { R, useTheme } from '../theme';
import { focusActive, useTimer } from '../timer';

/**
 * The card at the top of Home. While a focus session or break is running (or paused part-way) it shows the live countdown with
 * Pause/Resume. Otherwise it shows the normal "start focus" card, passed in as children.
 */
export default function HomeTimer({ children }: { children: React.ReactNode }): React.ReactElement {
  const t = useTheme();
  const tr = useT();
  const nav = useNavigation<any>();
  const s = useTimer();
  const strict = useShield((x) => x.strict);
  const activeId = useStore((x) => x.activeTaskId);
  const task = useStore((x) => x.tasks.find((k) => k.id === activeId) ?? null);

  const inSession = s.running || s.left < s.total;
  if (!inSession) return <>{children}</>;

  const isOver = s.over > 0;
  const locked = strict && focusActive(s) && !isOver;
  const shown = isOver ? s.over : s.left;
  const mm = (isOver ? '+' : '') + String(Math.floor(shown / 60)).padStart(2, '0');
  const ss = String(shown % 60).padStart(2, '0');
  const pct = isOver ? 100 : (s.total ? Math.max(0, Math.min(100, ((s.total - s.left) / s.total) * 100)) : 0);
  const label = s.mode === 'break' ? tr('home.live.break') : tr('home.live.focus');
  const statusText = isOver ? `${label} · OVERTIME` : s.running ? label : `${label} · ${tr('home.live.paused')}`;
  const toggle = (): void => { void (s.running ? s.pause() : s.start()); };

  return (
    <View style={[styles.card, { backgroundColor: t.card, borderColor: t.primary }]}>
      <View style={styles.row}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <View style={styles.state}>
            <View style={[styles.dot, { backgroundColor: s.running ? t.ok : t.warn }]} />
            <Text style={{ color: t.muted, fontSize: 12, fontWeight: '600', letterSpacing: 1 }}>{statusText.toUpperCase()}</Text>
          </View>
          <Text style={{ color: t.text, fontSize: 16, fontWeight: '600', marginTop: 6 }} numberOfLines={1}>{task ? task.title : tr('home.free')}</Text>
        </View>
        <Text accessibilityLabel={`${mm}:${ss}`} style={{ color: t.primary, fontSize: 52, fontWeight: '700', letterSpacing: -1.5, fontVariant: ['tabular-nums'] }}>{mm}:{ss}</Text>
      </View>

      <View style={[styles.track, { backgroundColor: t.primarySoft }]}><View style={{ width: `${Math.max(2, pct)}%`, height: '100%', backgroundColor: t.primary, borderRadius: 4 }} /></View>

      <View style={styles.buttons}>
        <Pressable onPress={toggle} disabled={locked && s.running} accessibilityRole="button" accessibilityLabel={isOver ? tr('focus.finish') : s.running ? tr('focus.pause') : tr('focus.resume')}
          style={[styles.btn, { backgroundColor: t.primary, opacity: locked && s.running ? 0.45 : 1 }]}>
          <Ionicons name={isOver ? 'stop' : s.running ? 'pause' : 'play'} size={20} color={t.onPrimary} />
          <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 15.5 }}>{isOver ? tr('focus.finish') : s.running ? tr('focus.pause') : tr('focus.resume')}</Text>
        </Pressable>
        <Pressable onPress={(): void => nav.navigate('Focus')} accessibilityRole="button" style={[styles.btn, { backgroundColor: t.primarySoft }]}>
          <Ionicons name="timer-outline" size={20} color={t.primary} />
          <Text style={{ color: t.primary, fontWeight: '700', fontSize: 15.5 }}>{tr('home.live.open')}</Text>
        </Pressable>
      </View>
      {locked ? <Text style={{ color: t.muted, fontSize: 12.5, marginTop: 10 }}>{tr('home.live.locked')}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1.5, borderRadius: R.hero, padding: 20 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  state: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', marginTop: 16 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 16 },
  btn: { flex: 1, height: 50, borderRadius: R.button - 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
