import React, { useEffect, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useStore } from '../store';
import { focusActive, useTimer } from '../timer';
import { useShield } from '../shield';
import { useTheme } from '../theme';
import Chip from '../components/Chip';
import Segmented from '../components/Segmented';

const SIZE = 264, STROKE = 12, RADIUS = (SIZE - STROKE) / 2, CIRC = 2 * Math.PI * RADIUS;
type IconName = React.ComponentProps<typeof Ionicons>['name'];

export default function FocusScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const s = useTimer();
  const tasks = useStore((x) => x.tasks);
  const activeId = useStore((x) => x.activeTaskId);
  const setActive = useStore((x) => x.setActive);
  const toggleDone = useStore((x) => x.toggleDone);
  const [pick, setPick] = useState(false);
  const sh = useShield();
  const strict = sh.strict;
  const locked = strict && focusActive(s);

  const active = tasks.find((x) => x.id === activeId) ?? null;
  const choices = tasks.filter((x) => !x.isCompleted || x.id === activeId);
  const frac = s.total ? Math.max(0, Math.min(1, s.left / s.total)) : 0;

  useEffect(() => {
    if (s.running) void activateKeepAwakeAsync('focus'); else void deactivateKeepAwake('focus');
    return () => { void deactivateKeepAwake('focus'); };
  }, [s.running]);

  const mm = String(Math.floor(s.left / 60)).padStart(2, '0'), ss = String(s.left % 60).padStart(2, '0');

  const Ctl = ({ icon, label, onPress, disabled, big }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; big?: boolean }) => {
    const size = big ? 78 : 54;
    return (
      <View style={{ alignItems: 'center', width: 92 }}>
        <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label}
          style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : 1,
            backgroundColor: big ? t.primary : t.card, borderWidth: big ? 0 : 1, borderColor: t.border }}>
          <Ionicons name={icon} size={big ? 32 : 22} color={big ? t.onPrimary : t.text} />
        </Pressable>
        <Text style={{ color: t.muted, fontSize: 12, marginTop: 8 }}>{label}</Text>
      </View>
    );
  };

  const shieldText = !sh.enabled ? 'Shield is off'
    : sh.mode === 'BLOCK_SELECTED' ? `Shield on · ${sh.blocked.length} app${sh.blocked.length === 1 ? '' : 's'} blocked` : 'Shield on · only allowed apps open';

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, alignItems: 'center', paddingBottom: 40 }}>
      <Text style={[styles.h, { color: t.text }]}>Focus</Text>

      <Segmented
        items={[{ key: 'focus', label: 'Focus' }, { key: 'break', label: 'Break' }]}
        value={s.mode} disabled={s.running} onChange={(m) => s.setMode(m)}
      />

      <Pressable onPress={() => setPick(true)} accessibilityRole="button" style={[styles.picker, { backgroundColor: t.card, borderColor: t.border }]}>
        <Ionicons name="bookmark-outline" size={18} color={t.primary} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.muted, fontSize: 12 }}>Active task</Text>
          <Text style={{ color: t.text, fontWeight: '600', marginTop: 1 }} numberOfLines={1}>{active ? active.title : 'No task (free focus)'}</Text>
        </View>
        <Ionicons name="chevron-down" size={18} color={t.muted} />
      </Pressable>

      {active ? (
        <View style={[styles.banner, { backgroundColor: t.card, borderColor: t.border }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.muted, fontSize: 12.5 }}>
              {active.subjectTag} · {active.loggedMinutes}m{active.estimatedMinutes ? ` / ${active.estimatedMinutes}m` : ''} · {active.completedPomodoros} pomodoro{active.completedPomodoros === 1 ? '' : 's'}
            </Text>
            {active.isCompleted ? <Text style={{ color: t.ok, fontSize: 12, marginTop: 2 }}>Completed. This session still counts.</Text> : null}
          </View>
          {!active.isCompleted ? (
            <Pressable onPress={() => toggleDone(active.id)} style={[styles.small, { backgroundColor: t.primarySoft }]}>
              <Text style={{ color: t.primary, fontWeight: '700' }}>Complete</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {locked ? (
        <View style={styles.lock}><Ionicons name="lock-closed" size={14} color={t.primary} /><Text style={{ color: t.primary, fontWeight: '700' }}>Strict mode: locked until the session ends</Text></View>
      ) : null}

      <View style={{ width: SIZE, height: SIZE, marginVertical: 26 }}>
        <Svg width={SIZE} height={SIZE}>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={t.primarySoft} strokeWidth={STROKE} fill="none" />
          <Circle
            cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={t.primary} strokeWidth={STROKE} fill="none" strokeLinecap="round"
            strokeDasharray={`${CIRC}`} strokeDashoffset={CIRC * (1 - frac)} rotation={-90} origin={`${SIZE / 2}, ${SIZE / 2}`}
          />
        </Svg>
        <View style={styles.center} pointerEvents="none">
          <Text style={{ color: t.text, fontSize: 58, fontWeight: '700', letterSpacing: -1.5, fontVariant: ['tabular-nums'] }}>{mm}:{ss}</Text>
          <Text style={{ color: t.muted, fontSize: 12.5, letterSpacing: 1, marginTop: 6 }}>{s.mode === 'focus' ? 'FOCUS SESSION' : 'BREAK'}</Text>
        </View>
      </View>

      <View style={styles.ctls}>
        <Ctl icon="refresh" label="Reset" onPress={() => s.reset()} disabled={locked} />
        <Ctl big icon={s.running ? 'pause' : 'play'} label={s.running ? 'Pause' : s.left < s.total ? 'Resume' : 'Start'}
          onPress={() => (s.running ? s.pause() : s.start())} disabled={locked && s.running} />
        {s.mode === 'focus'
          ? <Ctl icon="checkmark" label="Finish & log" onPress={() => s.finishEarly()} disabled={locked} />
          : <Ctl icon="play-skip-forward" label="Skip break" onPress={() => s.skip()} />}
      </View>

      <View style={[styles.shield, { backgroundColor: t.primarySoft }]}>
        <Ionicons name="shield-checkmark-outline" size={18} color={t.primary} />
        <Text style={{ color: t.primary, fontWeight: '600', fontSize: 13.5 }}>{shieldText}</Text>
      </View>

      <View style={[styles.row, { marginTop: 22 }]}>
        {[15, 25, 50].map((m) => <Chip key={m} label={`${m}m focus`} selected={s.focusMin === m} disabled={s.running} onPress={() => s.setDurations(m, undefined)} />)}
      </View>
      <View style={styles.row}>
        {[5, 10].map((m) => <Chip key={m} label={`${m}m break`} selected={s.breakMin === m} disabled={s.running} onPress={() => s.setDurations(undefined, m)} />)}
      </View>

      {s.message ? (
        <View style={[styles.banner, { backgroundColor: t.card, borderColor: t.border, marginTop: 14 }]}>
          <Text style={{ color: t.text, flex: 1 }}>{s.message}</Text>
          <Pressable onPress={() => useTimer.setState({ message: null })}><Text style={{ color: t.primary, fontWeight: '700' }}>OK</Text></Pressable>
        </View>
      ) : null}

      <Modal visible={pick} transparent animationType="slide" onRequestClose={() => setPick(false)}>
        <Pressable style={styles.scrim} onPress={() => setPick(false)}>
          <View style={[styles.sheet, { backgroundColor: t.bg }]}>
            <Text style={{ color: t.text, fontSize: 18, fontWeight: '700', marginBottom: 8 }}>Choose a task</Text>
            <FlatList
              data={[null, ...choices]}
              keyExtractor={(x) => x?.id ?? 'none'}
              renderItem={({ item }) => (
                <Pressable onPress={() => { setActive(item?.id ?? null); setPick(false); }} style={[styles.opt, { borderColor: t.border }]}>
                  <Text style={{ color: t.text, fontWeight: (item?.id ?? null) === activeId ? '800' : '400' }}>{item ? item.title : 'No task (free focus)'}</Text>
                </Pressable>
              )}
            />
          </View>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  h: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5, alignSelf: 'flex-start', marginBottom: 14 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  picker: { alignSelf: 'stretch', borderWidth: 1, borderRadius: 16, padding: 12, marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  banner: { alignSelf: 'stretch', borderWidth: 1, borderRadius: 16, padding: 12, marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  small: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  lock: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  ctls: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center' },
  shield: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'stretch', justifyContent: 'center', paddingVertical: 12, borderRadius: 16, marginTop: 24 },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '70%', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  opt: { paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
});
