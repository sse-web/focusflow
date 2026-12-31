import React, { useState } from 'react';
import { Linking, Modal, Text, View } from 'react-native';
import { FocusGuard } from '../../../modules/focus-guard';
import Chip from '../../components/Chip';
import { ParkingSheet } from '../../extras/Study';
import { useExtras, useOverlay } from '../../extras/store';
import { DeskClock, ZenGate } from '../../extras/Tools';
import { Button } from '../../extras/ui';
import { useShield } from '../../shield';
import { useTheme } from '../../theme';
import { useTimer } from '../../timer';
import { downloadOne } from '../downloads';

export type Mode = 'normal' | 'lockdown' | 'flip' | 'zen' | 'desk';
export const MODES: [Mode, string][] = [['normal', 'Normal'], ['lockdown', 'Lockdown'], ['flip', 'Flip'], ['zen', 'Zen'], ['desk', 'Desk']];
const CYCLES = [['50/10', 50, 10], ['90/20', 90, 20], ['180m exam', 180, 20], ['6h', 360, 30]] as const;
const wrap = { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' } as const;

export const useMode = (): Mode => useExtras((s) => (s.modes.lockdown ? 'lockdown' : s.modes.flip ? 'flip' : s.modes.zen ? 'zen' : s.modes.desk ? 'desk' : 'normal'));
export const choose = (m: Mode) => useExtras.setState((s) => ({ modes: { chain: s.modes.chain, lockdown: m === 'lockdown', flip: m === 'flip', zen: m === 'zen', desk: m === 'desk' } }));

/** focus.beforeStart: pick how this session should behave. */
export function ModeBar() {
  const t = useTheme();
  const mode = useMode();
  const chain = useExtras((s) => s.modes.chain);
  const focusMin = useTimer((s) => s.focusMin);
  const breakMin = useTimer((s) => s.breakMin);
  return (
    <View style={{ alignSelf: 'stretch', marginTop: 16 }}>
      <View style={wrap}>
        {CYCLES.map(([label, f, b]) => <Chip key={label} label={label} selected={focusMin === f && breakMin === b} onPress={() => useTimer.getState().setDurations(f, b)} />)}
        <Chip label="Auto cycles" selected={chain} onPress={() => useExtras.setState((s) => ({ modes: { ...s.modes, chain: !s.modes.chain } }))} />
      </View>
      {mode === 'lockdown' ? <Text style={{ color: t.muted, textAlign: 'center', fontSize: 12 }}>Other apps are covered only while the Shield is on.</Text> : null}
    </View>
  );
}

/** focus.active: which mode is running, and a way back to the desk clock or cover. */
export function ModePill() {
  const t = useTheme();
  const mode = useMode();
  if (mode === 'normal') return null;
  return (
    <View style={[wrap, { marginTop: 10, alignItems: 'center', gap: 8 }]}>
      <Text style={{ color: t.primary, fontWeight: '700' }}>{MODES.find((m) => m[0] === mode)![1]} mode</Text>
      {mode === 'desk' ? <Button soft label="Desk clock" onPress={() => useOverlay.setState({ deskHidden: false })} /> : null}
      {mode === 'lockdown' ? <Button soft label="Cover screen" onPress={() => useOverlay.setState({ lockHidden: false })} /> : null}
    </View>
  );
}

/** focus.controls: whether No-skip replaces Pause and Stop. */
export function useZen(): boolean {
  const zen = useExtras((s) => !!s.modes.zen);
  const focusing = useTimer((s) => s.running && s.mode === 'focus' && !s.over);
  const strict = useShield((s) => s.strict);
  return zen && focusing && !strict; // a strict session is already locked
}
export const ZenControls = () => <ZenGate />;

/** The lockdown cover. There is always a way off it, but leaving it never lifts the blocking. */
function Cover() {
  const t = useTheme();
  const left = useTimer((s) => s.left);
  const over = useTimer((s) => s.over);
  const shown = over > 0 ? over : left;
  const strict = useShield((s) => s.strict);
  return (
    <Modal visible statusBarTranslucent onRequestClose={() => {}}>
      <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 16 }}>
        <Text style={{ color: t.text, fontSize: 72, fontWeight: '200' }}>{over > 0 ? '+' : ''}{Math.floor(shown / 60)}:{String(shown % 60).padStart(2, '0')}</Text>
        <Text style={{ color: t.muted, textAlign: 'center' }}>Lockdown. Stay with it.</Text>
        <Button label="Emergency call" onPress={() => { void Linking.openURL('tel:112').catch(() => {}); }} />
        {strict
          ? <Button soft label="Show the app (blocking stays on)" onPress={() => useOverlay.setState({ lockHidden: true })} />
          : <ZenGate />}
      </View>
    </Modal>
  );
}

/** focus.overlay, drawn once for the whole app. */
export function Overlays() {
  const mode = useMode();
  const runningFocus = useTimer((s) => s.running && s.mode === 'focus');
  const over = useTimer((s) => s.over);
  const { lockHidden, deskHidden } = useOverlay();
  if (!runningFocus) return null;
  if (mode === 'lockdown' && !over && !lockHidden) return <Cover />;
  if (mode === 'desk' && !deskHidden) return <DeskClock onClose={() => useOverlay.setState({ deskHidden: true })} />;
  return null;
}

export function ParkingChip() {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ marginTop: 10 }}>
      <Button soft label="Park a thought" onPress={() => setOpen(true)} />
      {open ? <ParkingSheet onClose={() => setOpen(false)} /> : null}
    </View>
  );
}

export function ChimeChip() {
  const chime = useExtras((s) => s.chime);
  return (
    <View style={[wrap, { marginTop: 8 }]}>
      <Chip label="End chime" selected={chime} onPress={() => {
        if (!chime && !FocusGuard.soundFile('chime')) void downloadOne('sounds', 'chime').catch(() => {});
        useExtras.setState({ chime: !chime });
      }} />
    </View>
  );
}
