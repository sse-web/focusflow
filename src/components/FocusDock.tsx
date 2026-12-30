import React, { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FocusGuard } from '../../modules/focus-guard';
import { isFull } from '../edition';
import { useT, type Key } from '../i18n';
import { downloadOne } from '../plugins/downloads';
import { useEnabled } from '../plugins/enabled';
import { resolveSlot } from '../plugins/engine';
import { EXTENSIONS } from '../plugins/extensions';
import { choose, MODES, useMode } from '../plugins/slots/Focus';
import { useSettings, type Ambient } from '../settings';
import { previewSound } from '../sounds';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { useTimer } from '../timer';
import Challenge from './Challenge';
import UninstallCode from './UninstallCode';

type Icon = React.ComponentProps<typeof Ionicons>['name'];
const SOUNDS: Ambient[] = ['off', 'rain', 'white', 'brown', 'waves', 'pink', 'fan', 'binaural', 'lofi'];

/** Today's focus time, counting the running session second by second. */
function TodayTotal() {
  const t = useTheme();
  const sessions = useStore((x) => x.sessions);
  const live = useTimer((s) => (s.mode === 'focus' ? s.total - s.left + s.over : 0));
  const day = new Date().toDateString();
  const sec = live + 60 * sessions.reduce((n, x) => (new Date(x.startedAt).toDateString() === day ? n + x.minutes : n), 0);
  return (
    <Text style={{ color: t.muted, textAlign: 'center', fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
      Today {Math.floor(sec / 3600)}h {Math.floor(sec / 60) % 60}m {sec % 60}s
    </Text>
  );
}

/** Start in the middle, other buttons rising gently to each side. */
export default function FocusDock({ locked }: { locked: boolean }) {
  const t = useTheme();
  const tr = useT();
  const insets = useSafeAreaInsets();
  const s = useTimer();
  const mode = useMode();
  const ambient = useSettings((x) => x.ambient);
  const enabled = useEnabled();
  const hasModes = resolveSlot(EXTENSIONS, 'focus.beforeStart', isFull, enabled).some((e) => e.id === 'focusmodes');
  const [menu, setMenu] = useState<'mode' | 'sound' | null>(null);

  const [quit, setQuit] = useState<'finish' | 'reset' | null>(null);
  const act = (a: 'finish' | 'reset') => { void (a === 'finish' ? s.finishEarly() : s.reset()); };
  // Leaving a focus session before its target takes a small challenge.
  const leave = (a: 'finish' | 'reset') => {
    if (s.mode === 'focus' && !s.over && s.left > 0 && s.left < s.total) setQuit(a); else act(a);
  };

  const sound = async (a: Ambient) => {
    try {
      if (a !== 'off' && !FocusGuard.soundFile(a)) await downloadOne('sounds', a);
      useSettings.getState().set({ ambient: a });
      if (a !== 'off' && !previewSound(a)) Alert.alert(tr('snd.failed'), tr('snd.failedD'));
    } catch (e) { Alert.alert(tr('hub.failed'), (e as Error).message); }
  };

  const btn = (icon: Icon, label: string, onPress: () => void, lift: number, disabled?: boolean, main?: boolean) => (
    <View style={{ alignItems: 'center', width: main ? 80 : 56, transform: [{ translateY: -lift }], opacity: disabled ? 0.35 : 1 }}>
      <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label}
        style={{ width: main ? 76 : 50, height: main ? 76 : 50, borderRadius: 38, alignItems: 'center', justifyContent: 'center',
          backgroundColor: main ? t.primary : t.bg, borderWidth: main ? 0 : 1, borderColor: t.border }}>
        <Ionicons name={icon} size={main ? 32 : 21} color={main ? t.onPrimary : t.text} />
      </Pressable>
      <Text numberOfLines={1} style={{ color: t.muted, fontSize: 11, marginTop: 5 }}>{label}</Text>
    </View>
  );

  const rows: { key: string; label: string; on: boolean; pick: () => void }[] = menu === 'mode'
    ? MODES.map(([k, label]) => ({ key: k, label, on: mode === k, pick: () => { choose(k); setMenu(null); } }))
    : SOUNDS.map((a) => ({ key: a, label: tr(`snd.${a}` as Key), on: ambient === a, pick: () => { void sound(a); setMenu(null); } }));

  return (
    <View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingTop: 24, marginBottom: 12 }}>
        {hasModes ? btn('options-outline', MODES.find((m) => m[0] === mode)![1], () => setMenu('mode'), 24, s.running) : <View style={{ width: 56 }} />}
        {btn('refresh', tr('focus.reset'), () => leave('reset'), 8, locked)}
        {btn(s.over ? 'stop' : s.running ? 'pause' : 'play', s.over ? tr('focus.finish') : s.running ? tr('focus.pause') : s.left < s.total ? tr('focus.resume') : tr('focus.start'),
          () => { void (s.running ? s.pause() : s.start()); }, 0, locked && s.running, true)}
        {s.mode === 'focus'
          ? btn('checkmark', tr('focus.finish'), () => leave('finish'), 8, locked)
          : btn('play-skip-forward', tr('focus.skip'), () => { void s.skip(); }, 8)}
        {btn('musical-notes-outline', tr('focus.sound'), () => setMenu('sound'), 24)}
      </View>
      <TodayTotal />
      <UninstallCode />
      {quit ? <Challenge onPass={() => { setQuit(null); act(quit); }} onBack={() => setQuit(null)} /> : null}
      <Modal visible={!!menu} transparent animationType="slide" onRequestClose={() => setMenu(null)}>
        <Pressable style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' }} onPress={() => setMenu(null)}>
          <ScrollView style={{ flexGrow: 0, maxHeight: '70%', backgroundColor: t.card, borderTopLeftRadius: 28, borderTopRightRadius: 28 }}
            contentContainerStyle={{ padding: 20, paddingBottom: 20 + insets.bottom }}>
            {rows.map((r) => (
              <Pressable key={r.key} onPress={r.pick} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 14 }}>
                <Text style={{ color: r.on ? t.primary : t.text, fontSize: 16, fontWeight: r.on ? '800' : '500' }}>{r.label}</Text>
                {r.on ? <Ionicons name="checkmark" size={20} color={t.primary} /> : null}
              </Pressable>
            ))}
          </ScrollView>
        </Pressable>
      </Modal>
    </View>
  );
}
