import PluginSlot from '../components/PluginSlot';
import { previewSound } from '../sounds';
import { downloadOne } from '../plugins/downloads';
import { FocusGuard } from '../../modules/focus-guard';
import React, { useEffect, useState } from 'react';
import { Alert, FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import Svg, { Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useStore } from '../store';
import { focusActive, useTimer } from '../timer';
import { useShield } from '../shield';
import { useTheme } from '../theme';
import Chip from '../components/Chip';
import PresetEditor from '../components/PresetEditor';
import { useT, type Key } from '../i18n';
import { useSettings, type Ambient } from '../settings';

const SIZE = 256, STROKE = 10, RADIUS = (SIZE - STROKE) / 2, CIRC = 2 * Math.PI * RADIUS;
const INNER = RADIUS - 16;
type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** FocusFlow 4.0 Beta UI — Obsidian Dual-Ring Focus Timer & Bento Controls. */
export default function BetaFocusScreen() {
  const t = useTheme();
  const tr = useT();
  const presets = useSettings((x) => x.presets);
  const removePreset = useSettings((x) => x.removePreset);
  const [editor, setEditor] = useState(false);
  const ambient = useSettings((x) => x.ambient);
  const setSettings = useSettings((x) => x.set);
  const chooseSound = async (a: Ambient) => {
    try {
      if (a !== 'off' && !FocusGuard.soundFile(a)) await downloadOne('sounds', a);
      setSettings({ ambient: a });
      if (a !== 'off' && !previewSound(a)) Alert.alert(tr('snd.failed'), tr('snd.failedD'));
    } catch (e) {
      Alert.alert(tr('hub.failed'), (e as Error).message);
    }
  };
  const rateSession = useStore((x) => x.rateSession);
  const route = useRoute<any>();
  const navigation = useNavigation<any>();

  useEffect(() => {
    if (route.params?.start) { void useTimer.getState().quickStart(); navigation.setParams({ start: undefined }); }
  }, [route.params?.start]);

  const insets = useSafeAreaInsets();
  const s = useTimer();
  const tasks = useStore((x) => x.tasks);
  const activeId = useStore((x) => x.activeTaskId);
  const setActive = useStore((x) => x.setActive);
  const toggleDone = useStore((x) => x.toggleDone);
  const [pick, setPick] = useState(false);
  const sh = useShield();
  const locked = sh.strict && focusActive(s);

  const active = tasks.find((x) => x.id === activeId) ?? null;
  const choices = tasks.filter((x) => !x.isCompleted || x.id === activeId);
  const frac = s.total ? Math.max(0, Math.min(1, s.left / s.total)) : 0;

  useEffect(() => {
    if (s.running) void activateKeepAwakeAsync('focus'); else void deactivateKeepAwake('focus');
    return () => { void deactivateKeepAwake('focus'); };
  }, [s.running]);

  const mm = String(Math.floor(s.left / 60)).padStart(2, '0');
  const ss = String(s.left % 60).padStart(2, '0');
  const card = { backgroundColor: t.card, borderColor: t.border };

  const shieldActive = sh.enabled && s.mode === 'focus';
  const shieldText = !sh.enabled
    ? 'Shield off'
    : s.mode === 'break'
    ? tr('focus.shieldBreak')
    : sh.mode === 'BLOCK_SELECTED'
    ? `Shield · ${sh.blocked.length} blocked`
    : 'Shield · Allowlist';

  return (
    <ScrollView
      style={{ backgroundColor: t.bg }}
      contentContainerStyle={{ padding: 18, paddingTop: insets.top + 12, paddingBottom: 112 + insets.bottom }}
    >
      <PluginSlot name="focus.header" />

      {/* Top Row: Title + Live Shield Pill */}
      <View style={styles.topRow}>
        <Text style={[styles.h, { color: t.text }]}>{tr('focus.title')}</Text>
        <View style={[styles.statusPill, { backgroundColor: shieldActive ? 'rgba(16,185,129,0.14)' : t.card, borderColor: shieldActive ? t.ok : t.border }]}>
          <View style={[styles.dot, { backgroundColor: shieldActive ? t.ok : t.muted }]} />
          <Text style={{ color: shieldActive ? t.ok : t.muted, fontSize: 12, fontWeight: '700' }}>{shieldText}</Text>
        </View>
      </View>

      {/* Mode Pill Switcher */}
      <View style={[styles.pillSwitch, card]}>
        {(['focus', 'break'] as const).map((m) => {
          const sel = s.mode === m;
          return (
            <Pressable
              key={m}
              disabled={s.running}
              onPress={() => s.setMode(m)}
              style={[styles.pillOpt, sel && { backgroundColor: t.primary }, { opacity: s.running && !sel ? 0.5 : 1 }]}
            >
              <Text style={{ color: sel ? t.onPrimary : t.muted, fontWeight: '800', fontSize: 13.5 }}>
                {m === 'focus' ? tr('focus.title') : tr('focus.break')}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Task Pill Selector */}
      <Pressable onPress={() => setPick(true)} accessibilityRole="button" style={[styles.taskPill, card]}>
        <View style={[styles.taskDot, { backgroundColor: active ? t.primary : t.muted }]} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.text, fontWeight: '700', fontSize: 14.5 }} numberOfLines={1}>
            {active ? active.title : tr('focus.none')}
          </Text>
          {active ? (
            <Text style={{ color: t.muted, fontSize: 12, marginTop: 1 }}>
              {active.subjectTag} · {active.loggedMinutes}m{active.estimatedMinutes ? ` / ${active.estimatedMinutes}m` : ''}
            </Text>
          ) : null}
        </View>
        {active && !active.isCompleted ? (
          <Pressable onPress={() => toggleDone(active.id)} style={[styles.donePill, { backgroundColor: t.primarySoft }]}>
            <Ionicons name="checkmark" size={16} color={t.primary} />
          </Pressable>
        ) : null}
        <Ionicons name="chevron-down" size={18} color={t.muted} />
      </Pressable>

      {/* Hero Obsidian Dial Card */}
      <View style={[styles.dialCard, { backgroundColor: t.card, borderColor: s.running ? t.primary : t.border }]}>
        {locked ? (
          <View style={[styles.lockBadge, { backgroundColor: t.primarySoft }]}>
            <Ionicons name="lock-closed" size={13} color={t.primary} />
            <Text style={{ color: t.primary, fontSize: 11.5, fontWeight: '800' }}>STRICT LOCK ACTIVE</Text>
          </View>
        ) : null}

        <View style={{ width: SIZE, height: SIZE, alignSelf: 'center', marginVertical: 14 }}>
          <Svg width={SIZE} height={SIZE}>
            <Circle cx={SIZE / 2} cy={SIZE / 2} r={INNER} stroke={t.border} strokeWidth={1.5} strokeDasharray="4 6" fill="none" />
            <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={t.primarySoft} strokeWidth={STROKE} fill="none" />
            <Circle
              cx={SIZE / 2} cy={SIZE / 2} r={RADIUS}
              stroke={s.mode === 'break' ? t.ok : t.primary}
              strokeWidth={STROKE} fill="none" strokeLinecap="round"
              strokeDasharray={`${CIRC}`} strokeDashoffset={CIRC * (1 - frac)}
              rotation={-90} origin={`${SIZE / 2}, ${SIZE / 2}`}
            />
          </Svg>
          <View style={styles.center} pointerEvents="none">
            <Text style={{ color: t.text, fontSize: 56, fontWeight: '800', letterSpacing: -2, fontVariant: ['tabular-nums'] }}>{mm}:{ss}</Text>
            <View style={[styles.phasePill, { backgroundColor: t.primarySoft }]}>
              <Text style={{ color: t.primary, fontSize: 10.5, fontWeight: '800', letterSpacing: 1 }}>
                {s.mode === 'focus' ? 'DEEP FOCUS' : 'RECHARGE'}
              </Text>
            </View>
          </View>
        </View>

        <PluginSlot name="focus.controls" fallback={(
          <View style={styles.ctls}>
            <Pressable onPress={() => s.reset()} disabled={locked} accessibilityRole="button" accessibilityLabel={tr('focus.reset')}
              style={[styles.sideBtn, { backgroundColor: t.bg, borderColor: t.border, opacity: locked ? 0.35 : 1 }]}>
              <Ionicons name="refresh" size={22} color={t.text} />
            </Pressable>

            <Pressable
              onPress={() => (s.running ? s.pause() : s.start())}
              disabled={locked && s.running}
              accessibilityRole="button"
              style={[styles.mainPill, { backgroundColor: t.primary, opacity: locked && s.running ? 0.45 : 1 }]}
            >
              <Ionicons name={s.running ? 'pause' : 'play'} size={24} color={t.onPrimary} />
              <Text style={{ color: t.onPrimary, fontSize: 16, fontWeight: '800' }}>
                {s.running ? tr('focus.pause') : s.left < s.total ? tr('focus.resume') : tr('focus.start')}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => (s.mode === 'focus' ? s.finishEarly() : s.skip())}
              disabled={s.mode === 'focus' && locked}
              accessibilityRole="button"
              accessibilityLabel={s.mode === 'focus' ? tr('focus.finish') : tr('focus.skip')}
              style={[styles.sideBtn, { backgroundColor: t.bg, borderColor: t.border, opacity: s.mode === 'focus' && locked ? 0.35 : 1 }]}
            >
              <Ionicons name={(s.mode === 'focus' ? 'checkmark' : 'play-skip-forward') as IconName} size={22} color={t.text} />
            </Pressable>
          </View>
        )} />
      </View>

      <View style={{ marginTop: 12 }}>
        {s.running || s.left < s.total ? <PluginSlot name="focus.active" /> : <PluginSlot name="focus.beforeStart" />}
      </View>

      {/* Bento Card: Presets */}
      <View style={[styles.bentoCard, card]}>
        <Text style={[styles.secLabel, { color: t.muted }]}>{tr('focus.presets').toUpperCase()}</Text>
        <View style={styles.wrap}>
          {presets.map((p) => (
            <Chip key={`${p.f}-${p.b}`} label={`${p.f}/${p.b}`} selected={s.focusMin === p.f && s.breakMin === p.b} disabled={s.running}
              onPress={() => s.setDurations(p.f, p.b)} onLongPress={() => removePreset(p)} />
          ))}
          <Chip label={tr('focus.addpreset')} disabled={s.running} onPress={() => setEditor(true)} />
        </View>
        <View style={[styles.wrap, { marginTop: 6 }]}>
          {[15, 25, 50].map((m) => <Chip key={m} label={`${m}m`} selected={s.focusMin === m} disabled={s.running} onPress={() => s.setDurations(m, undefined)} />)}
          {[5, 10].map((m) => <Chip key={`b-${m}`} label={`${m}m break`} selected={s.breakMin === m} disabled={s.running} onPress={() => s.setDurations(undefined, m)} />)}
        </View>
      </View>

      {/* Bento Card: Ambient Soundscape */}
      <View style={[styles.bentoCard, card]}>
        <Text style={[styles.secLabel, { color: t.muted }]}>{tr('focus.sound').toUpperCase()}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: 'row' }}>
            {(['off', 'rain', 'white', 'brown', 'waves', 'pink', 'fan', 'binaural', 'lofi'] as Ambient[]).map((a) => (
              <Chip key={a} label={tr(`snd.${a}` as Key)} selected={ambient === a} onPress={() => { void chooseSound(a); }} />
            ))}
          </View>
        </ScrollView>
      </View>

      <PluginSlot name="focus.footer" />

      {s.message ? (
        <View style={[styles.bentoCard, card, { flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
          <Text style={{ color: t.text, flex: 1 }}>{s.message}</Text>
          <Pressable onPress={() => { useTimer.setState({ message: null }); }}><Text style={{ color: t.primary, fontWeight: '800' }}>OK</Text></Pressable>
        </View>
      ) : null}

      <Modal visible={!!s.reflectId} transparent animationType="fade" onRequestClose={() => { useTimer.setState({ reflectId: null }); }}>
        <View style={styles.dim}>
          <View style={[styles.reflect, { backgroundColor: t.card, borderColor: t.border }]}>
            <Text style={{ color: t.text, fontSize: 20, fontWeight: '800', textAlign: 'center' }}>{tr('ref.title')}</Text>
            <View style={styles.rates}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${n}: ${tr(`ref.${n}` as Key)}`}
                  onPress={() => { if (s.reflectId) rateSession(s.reflectId, n); useTimer.setState({ reflectId: null }); }}
                  style={{ alignItems: 'center', width: 56 }}>
                  <View style={[styles.rate, { backgroundColor: t.primarySoft }]}><Text style={{ color: t.primary, fontSize: 19, fontWeight: '800' }}>{n}</Text></View>
                  <Text style={{ color: t.muted, fontSize: 11, marginTop: 6, textAlign: 'center' }} numberOfLines={2}>{tr(`ref.${n}` as Key)}</Text>
                </Pressable>
              ))}
            </View>
            <Pressable onPress={() => { useTimer.setState({ reflectId: null }); }} style={{ alignItems: 'center', paddingVertical: 8 }}>
              <Text style={{ color: t.muted, fontWeight: '700' }}>{tr('ref.skip')}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {editor ? <PresetEditor onClose={() => setEditor(false)} /> : null}

      <Modal visible={pick} transparent animationType="slide" onRequestClose={() => setPick(false)}>
        <Pressable style={styles.scrim} onPress={() => setPick(false)}>
          <View style={[styles.sheet, { backgroundColor: t.card, paddingBottom: 20 + insets.bottom }]}>
            <Text style={{ color: t.text, fontSize: 18, fontWeight: '800', marginBottom: 8 }}>Choose a task</Text>
            <FlatList
              data={[null, ...choices]}
              keyExtractor={(x) => x?.id ?? 'none'}
              renderItem={({ item }) => (
                <Pressable onPress={() => { setActive(item?.id ?? null); setPick(false); }} style={[styles.opt, { borderColor: t.border }]}>
                  <Text style={{ color: t.text, fontWeight: (item?.id ?? null) === activeId ? '800' : '500' }}>{item ? item.title : tr('focus.none')}</Text>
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
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  h: { fontSize: 28, fontWeight: '800', letterSpacing: -0.6 },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  pillSwitch: { flexDirection: 'row', borderWidth: 1, borderRadius: 999, padding: 4, marginBottom: 12 },
  pillOpt: { flex: 1, paddingVertical: 10, borderRadius: 999, alignItems: 'center' },
  taskPill: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 14 },
  taskDot: { width: 10, height: 10, borderRadius: 5 },
  donePill: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  dialCard: { borderWidth: 1.2, borderRadius: 28, padding: 18 },
  lockBadge: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, marginBottom: 4 },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  phasePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, marginTop: 8 },
  ctls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, marginTop: 8 },
  sideBtn: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  mainPill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 56, paddingHorizontal: 28, borderRadius: 999 },
  bentoCard: { borderWidth: 1, borderRadius: 22, padding: 16, marginTop: 12 },
  secLabel: { fontSize: 11.5, fontWeight: '800', letterSpacing: 1, marginBottom: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  reflect: { borderWidth: 1, borderRadius: 26, padding: 20 },
  rates: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 20 },
  rate: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '70%', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20 },
  opt: { paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
});
