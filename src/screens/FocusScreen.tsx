import { ParkingSheet } from '../extras/Study';
import { ZenGate } from '../extras/Tools';
import { Button } from '../extras/ui';
import { useExtras } from '../extras/store';
import { useBuiltin } from '../plugins/useBuiltin';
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
import Segmented from '../components/Segmented';
import PresetEditor from '../components/PresetEditor';
import { useT, type Key } from '../i18n';
import { useSettings, type Ambient } from '../settings';

const SIZE = 264, STROKE = 12, RADIUS = (SIZE - STROKE) / 2, CIRC = 2 * Math.PI * RADIUS;
type IconName = React.ComponentProps<typeof Ionicons>['name'];

function FocusExtras() {
  const t = useTheme();
  const parking = useBuiltin('parking');
  const chime = useExtras((x) => x.chime);
  const [open, setOpen] = useState(false);
  return (
    <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 14 }}>
      {parking ? <Button soft label="Park a thought" onPress={() => setOpen(true)} /> : null}
      <Button soft label={chime ? 'End chime: on' : 'End chime: off'} onPress={() => {
        if (!chime && !FocusGuard.soundFile('chime')) void downloadOne('sounds', 'chime').catch(() => {});
        useExtras.setState({ chime: !chime });
      }} />
      {open ? <ParkingSheet onClose={() => setOpen(false)} /> : null}
    </View>
  );
}

export default function FocusScreen() {
  const t = useTheme();
  const tr = useT();
  const presets = useSettings((x) => x.presets);
  const removePreset = useSettings((x) => x.removePreset);
  const [editor, setEditor] = useState(false);
  const ambient = useSettings((x) => x.ambient);
  const setSettings = useSettings((x) => x.set);
  const chooseSound = async (a: Ambient) => {
    try { if (a !== 'off' && !FocusGuard.soundFile(a)) await downloadOne('sounds', a); setSettings({ ambient: a });
      if (a !== 'off' && !previewSound(a)) Alert.alert(tr('snd.failed'), tr('snd.failedD'));
    }
    catch (e) { Alert.alert(tr('hub.failed'), (e as Error).message); }
  };
  const rateSession = useStore((x) => x.rateSession);
  const route = useRoute<any>();
  const navigation = useNavigation<any>();

  // The home screen widget opens this tab with ?start=1.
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
  const strict = sh.strict;
  const locked = strict && focusActive(s);
  const zenOn = useExtras((x) => x.modes.zen);
  const modesOn = useBuiltin('focusmodes');
  const zen = modesOn && zenOn && s.running && s.mode === 'focus' && !strict;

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
    : s.mode === 'break' ? tr('focus.shieldBreak')
    : sh.mode === 'BLOCK_SELECTED' ? `Shield on · ${sh.blocked.length} app${sh.blocked.length === 1 ? '' : 's'} blocked` : 'Shield on · only allowed apps open';

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, alignItems: 'center', paddingBottom: 40 }}>
      <Text style={[styles.h, { color: t.text }]}>{tr('focus.title')}</Text>

      <Segmented
        items={[{ key: 'focus', label: tr('focus.title') }, { key: 'break', label: tr('focus.break') }]}
        value={s.mode} disabled={s.running} onChange={(m) => s.setMode(m)}
      />

      <Pressable onPress={() => setPick(true)} accessibilityRole="button" style={[styles.picker, { backgroundColor: t.card, borderColor: t.border }]}>
        <Ionicons name="bookmark-outline" size={18} color={t.primary} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.muted, fontSize: 12 }}>{tr('focus.task')}</Text>
          <Text style={{ color: t.text, fontWeight: '600', marginTop: 1 }} numberOfLines={1}>{active ? active.title : tr('focus.none')}</Text>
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

      {zen ? <ZenGate /> : (
      <View style={styles.ctls}>
        <Ctl icon="refresh" label={tr('focus.reset')} onPress={() => s.reset()} disabled={locked} />
        <Ctl big icon={s.running ? 'pause' : 'play'} label={s.running ? tr('focus.pause') : s.left < s.total ? tr('focus.resume') : tr('focus.start')}
          onPress={() => (s.running ? s.pause() : s.start())} disabled={locked && s.running} />
        {s.mode === 'focus'
          ? <Ctl icon="checkmark" label={tr('focus.finish')} onPress={() => s.finishEarly()} disabled={locked} />
          : <Ctl icon="play-skip-forward" label={tr('focus.skip')} onPress={() => s.skip()} />}
      </View>
      )}

      <View style={[styles.shield, { backgroundColor: t.primarySoft }]}>
        <Ionicons name="shield-checkmark-outline" size={18} color={t.primary} />
        <Text style={{ color: t.primary, fontWeight: '600', fontSize: 13.5 }}>{shieldText}</Text>
      </View>
      <FocusExtras />

      <View style={{ alignSelf: 'stretch', marginTop: 22 }}>
        <Text style={{ color: t.muted, fontSize: 12.5, fontWeight: '600', letterSpacing: 1, marginBottom: 8 }}>{tr('focus.presets').toUpperCase()}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {presets.map((p) => (
            <Chip key={`${p.f}-${p.b}`} label={`${p.f}/${p.b}`} selected={s.focusMin === p.f && s.breakMin === p.b} disabled={s.running}
              onPress={() => s.setDurations(p.f, p.b)} onLongPress={() => removePreset(p)} />
          ))}
          <Chip label={tr('focus.addpreset')} disabled={s.running} onPress={() => setEditor(true)} />
        </View>
        <Text style={{ color: t.muted, fontSize: 12, marginTop: 2 }}>{tr('focus.holdhint')}</Text>
      </View>

      <View style={{ alignSelf: 'stretch', marginTop: 18 }}>
        <Text style={{ color: t.muted, fontSize: 12.5, fontWeight: '600', letterSpacing: 1, marginBottom: 8 }}>{tr('focus.sound').toUpperCase()}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {(['off', 'rain', 'white', 'brown', 'waves', 'pink', 'fan', 'binaural', 'lofi'] as Ambient[]).map((a) => (
            <Chip key={a} label={tr(`snd.${a}` as Key)} selected={ambient === a} onPress={() => { void chooseSound(a); }} />
          ))}
        </View>
      </View>

      <View style={[styles.row, { marginTop: 10 }]}>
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

      <Modal visible={!!s.reflectId} transparent animationType="fade" onRequestClose={() => {useTimer.setState({ reflectId: null })}}>
        <View style={styles.dim}>
          <View style={[styles.reflect, { backgroundColor: t.bg, borderColor: t.border }]}>
            <Text style={{ color: t.text, fontSize: 20, fontWeight: '700', textAlign: 'center' }}>{tr('ref.title')}</Text>
            <View style={styles.rates}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${n}: ${tr(`ref.${n}` as Key)}`}
                  onPress={() => { if (s.reflectId) rateSession(s.reflectId, n); useTimer.setState({ reflectId: null }); }}
                  style={{ alignItems: 'center', width: 58 }}>
                  <View style={[styles.rate, { backgroundColor: t.primarySoft }]}><Text style={{ color: t.primary, fontSize: 20, fontWeight: '700' }}>{n}</Text></View>
                  <Text style={{ color: t.muted, fontSize: 11, marginTop: 6, textAlign: 'center' }} numberOfLines={2}>{tr(`ref.${n}` as Key)}</Text>
                </Pressable>
              ))}
            </View>
            <Pressable onPress={() => useTimer.setState({ reflectId: null })} style={{ alignItems: 'center', paddingVertical: 8 }}>
              <Text style={{ color: t.muted, fontWeight: '600' }}>{tr('ref.skip')}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {editor ? <PresetEditor onClose={() => setEditor(false)} /> : null}

      <Modal visible={pick} transparent animationType="slide" onRequestClose={() => setPick(false)}>
        <Pressable style={styles.scrim} onPress={() => setPick(false)}>
          <View style={[styles.sheet, { backgroundColor: t.bg, paddingBottom: 20 + insets.bottom }]}>
            <Text style={{ color: t.text, fontSize: 18, fontWeight: '700', marginBottom: 8 }}>Choose a task</Text>
            <FlatList
              data={[null, ...choices]}
              keyExtractor={(x) => x?.id ?? 'none'}
              renderItem={({ item }) => (
                <Pressable onPress={() => { setActive(item?.id ?? null); setPick(false); }} style={[styles.opt, { borderColor: t.border }]}>
                  <Text style={{ color: t.text, fontWeight: (item?.id ?? null) === activeId ? '800' : '400' }}>{item ? item.title : tr('focus.none')}</Text>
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
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  ctls: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center' },
  shield: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'stretch', justifyContent: 'center', paddingVertical: 12, borderRadius: 16, marginTop: 24 },
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 20 },
  reflect: { borderWidth: 1, borderRadius: 24, padding: 20 },
  rates: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 20 },
  rate: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '70%', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  opt: { paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
});
