import React, { useEffect, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useStore } from '../store';
import { focusActive, useTimer } from '../timer';
import { useShield } from '../shield';
import { useTheme } from '../theme';
import Chip from '../components/Chip';

const SIZE = 260, STROKE = 14, RADIUS = (SIZE - STROKE) / 2, CIRC = 2 * Math.PI * RADIUS;

export default function FocusScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const s = useTimer();
  const tasks = useStore((x) => x.tasks);
  const activeId = useStore((x) => x.activeTaskId);
  const setActive = useStore((x) => x.setActive);
  const toggleDone = useStore((x) => x.toggleDone);
  const [pick, setPick] = useState(false);
  const strict = useShield((x) => x.strict);
  const locked = strict && focusActive(s);

  const active = tasks.find((x) => x.id === activeId) ?? null;
  const choices = tasks.filter((x) => !x.isCompleted || x.id === activeId);
  const frac = s.total ? Math.max(0, Math.min(1, s.left / s.total)) : 0;

  useEffect(() => {
    if (s.running) void activateKeepAwakeAsync('focus'); else void deactivateKeepAwake('focus');
    return () => { void deactivateKeepAwake('focus'); };
  }, [s.running]);

  const mm = String(Math.floor(s.left / 60)).padStart(2, '0'), ss = String(s.left % 60).padStart(2, '0');
  const btn = [styles.btn, { borderColor: t.border }];

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 8, alignItems: 'center', paddingBottom: 40 }}>
      <Text style={[styles.h, { color: t.text }]}>Focus</Text>

      <View style={styles.row}>
        <Chip label="Focus" selected={s.mode === 'focus'} disabled={s.running} onPress={() => s.setMode('focus')} />
        <Chip label="Break" selected={s.mode === 'break'} disabled={s.running} onPress={() => s.setMode('break')} />
      </View>

      <Pressable onPress={() => setPick(true)} style={[styles.picker, { backgroundColor: t.card, borderColor: t.border }]}>
        <Text style={{ color: t.muted, fontSize: 12 }}>Active task</Text>
        <Text style={{ color: t.text, fontWeight: '600' }} numberOfLines={1}>{active ? active.title : 'No task (free focus)'}</Text>
      </Pressable>

      {active ? (
        <View style={[styles.banner, { backgroundColor: t.card, borderColor: t.primary }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.text, fontWeight: '700' }} numberOfLines={1}>{active.title}</Text>
            <Text style={{ color: t.muted, fontSize: 12, marginTop: 2 }}>
              {active.subjectTag} · {active.loggedMinutes}m{active.estimatedMinutes ? ` / ${active.estimatedMinutes}m` : ''} · 🍅 {active.completedPomodoros}
            </Text>
            {active.isCompleted ? <Text style={{ color: t.ok, fontSize: 12, marginTop: 2 }}>Completed. This session still counts.</Text> : null}
          </View>
          {!active.isCompleted ? (
            <Pressable onPress={() => toggleDone(active.id)} style={[styles.small, { backgroundColor: t.primary }]}>
              <Text style={{ color: t.onPrimary, fontWeight: '700' }}>✓ Complete</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {locked ? <Text style={{ color: t.primary, fontWeight: '700', marginTop: 12 }}>🔒 Strict mode: locked until the session ends</Text> : null}
      <View style={{ width: SIZE, height: SIZE, marginVertical: 18 }}>
        <Svg width={SIZE} height={SIZE}>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={t.primarySoft} strokeWidth={STROKE} fill="none" />
          <Circle
            cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={t.primary} strokeWidth={STROKE} fill="none" strokeLinecap="round"
            strokeDasharray={`${CIRC}`} strokeDashoffset={CIRC * (1 - frac)} rotation={-90} origin={`${SIZE / 2}, ${SIZE / 2}`}
          />
        </Svg>
        <View style={styles.center} pointerEvents="none">
          <Text style={{ color: t.text, fontSize: 54, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{mm}:{ss}</Text>
          <Text style={{ color: t.muted }}>{s.mode === 'focus' ? 'Focus session' : 'Break'}</Text>
        </View>
      </View>

      <View style={styles.row}>
        <Pressable onPress={() => (s.running ? s.pause() : s.start())} disabled={locked && s.running} style={[styles.btn, { backgroundColor: t.primary, borderColor: t.primary, minWidth: 120, opacity: locked && s.running ? 0.4 : 1 }]}>
          <Text style={{ color: t.onPrimary, fontWeight: '800' }}>{s.running ? 'Pause' : s.left < s.total ? 'Resume' : 'Start'}</Text>
        </Pressable>
        <Pressable onPress={() => s.reset()} disabled={locked} style={[btn, locked && { opacity: 0.4 }]}><Text style={{ color: t.text, fontWeight: '600' }}>Reset</Text></Pressable>
        {s.mode === 'focus'
          ? <Pressable onPress={() => s.finishEarly()} disabled={locked} style={[btn, locked && { opacity: 0.4 }]}><Text style={{ color: t.text, fontWeight: '600' }}>Finish & log</Text></Pressable>
          : <Pressable onPress={() => s.skip()} style={btn}><Text style={{ color: t.text, fontWeight: '600' }}>Skip break</Text></Pressable>}
      </View>

      <View style={[styles.row, { marginTop: 18 }]}>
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
  h: { fontSize: 28, fontWeight: '800', alignSelf: 'flex-start', marginBottom: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  picker: { alignSelf: 'stretch', borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 6 },
  banner: { alignSelf: 'stretch', borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  small: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 9 },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  btn: { paddingHorizontal: 18, paddingVertical: 12, borderRadius: 11, borderWidth: 1, alignItems: 'center' },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '70%', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16 },
  opt: { paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
});
