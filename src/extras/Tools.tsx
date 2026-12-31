import { useOption } from '../plugins/optionsStore';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, Switch, Text, View, useWindowDimensions } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { FocusGuard } from '../../modules/focus-guard';
import AppIcon from '../components/AppIcon';
import FullSheet from '../components/FullSheet';
import { useShield } from '../shield';
import { useStore } from '../store';
import { focusActive, useTimer } from '../timer';
import { useTheme } from '../theme';
import { csv } from './logic';
import { useExtras, type PaletteName } from './store';
import { Button, Card, Input } from './ui';
import Chip from '../components/Chip';

const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/** A black, sideways countdown for the desk. Tap to leave. */
export function DeskClock({ onClose }: { onClose: () => void }) {
  useKeepAwake('desk');
  const { width, height } = useWindowDimensions();
  const left = useTimer((s) => s.left);
  const over = useTimer((s) => s.over);
  const display = (over > 0 ? '+' : '') + clock(over > 0 ? over : left);
  const [now, setNow] = useState(new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(id); }, []);
  return (
    <Modal visible statusBarTranslucent onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: height, height: width, transform: [{ rotate: '90deg' }], alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#E8E8F0', fontSize: width * 0.42, fontWeight: '200', fontVariant: ['tabular-nums'] }}>{display}</Text>
          <Text style={{ color: '#6A6A7A', fontSize: 22 }}>{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
        </View>
      </Pressable>
    </Modal>
  );
}

const CYCLES = [['50 / 10', 50, 10], ['90 / 20', 90, 20], ['180 min mock', 180, 20]] as const;

export function FocusModesSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const modes = useExtras((s) => s.modes);
  const timer = useTimer();
  const strict = useShield((s) => s.strict);
  const locked = strict && focusActive(timer);
  const [desk, setDesk] = useState(false);
  const row = (key: keyof typeof modes, title: string, text: string) => (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}><Text style={{ color: t.text, fontWeight: '700' }}>{title}</Text><Text style={{ color: t.muted, fontSize: 12.5 }}>{text}</Text></View>
        <Switch value={modes[key]} disabled={locked && modes[key]} onValueChange={(v) => { useExtras.setState({ modes: key === 'chain' ? { ...modes, chain: v } : { chain: modes.chain, lockdown: false, flip: false, zen: false, desk: false, [key]: v } }); }} trackColor={{ true: t.primary }} />
      </View>
    </Card>
  );
  return (
    <FullSheet title="Focus modes" onClose={onClose}>
      {row('lockdown', 'Lockdown', 'During a session every app is covered except phone, messages, maps and your home screen. Needs the Shield turned on.')}
      {row('flip', 'Flip to focus', 'The timer runs while the phone lies face down. In strict mode it vibrates instead of pausing.')}
      {row('zen', 'No-skip', 'Ending a session early takes a short wait and typing STOP.')}
      {row('chain', 'Auto cycles', 'Breaks and the next session start by themselves.')}
      <Text style={{ color: t.muted, marginTop: 14, fontWeight: '700' }}>LONG SESSIONS</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }}>
        {CYCLES.map(([label, f, b]) => <Chip key={label} label={label} selected={timer.focusMin === f && timer.breakMin === b} disabled={timer.running} onPress={() => timer.setDurations(f, b)} />)}
      </View>
      <View style={{ marginTop: 10 }}><Button label="Open desk clock" onPress={() => setDesk(true)} /></View>
      {desk ? <DeskClock onClose={() => setDesk(false)} /> : null}
    </FullSheet>
  );
}

/** Replaces Pause and Stop while "No-skip" is on. */
export function ZenGate() {
  const t = useTheme();
  const [since, setSince] = useState(0);
  const [word, setWord] = useState('');
  const [now, setNow] = useState(Date.now());
  const seconds = useOption('focusmodes', 'zenWaitSec', 30);
  useEffect(() => { if (!since) return; const id = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(id); }, [since]);
  if (!since) return <Button soft label="End early…" onPress={() => { setSince(Date.now()); setNow(Date.now()); }} />;
  const wait = Math.max(0, Math.ceil(seconds - (now - since) / 1000));
  return (
    <View style={{ alignSelf: 'stretch', gap: 8 }}>
      <Text style={{ color: t.muted, textAlign: 'center' }}>{wait ? `Take a breath. ${wait}s` : 'Type STOP to end this session.'}</Text>
      {!wait ? <Input value={word} onChangeText={setWord} autoCapitalize="characters" placeholder="STOP" /> : null}
      <Button label="End session" disabled={wait > 0 || word.trim().toUpperCase() !== 'STOP'} onPress={() => { void useTimer.getState().reset(); setSince(0); setWord(''); }} />
      <Button soft label="Keep going" onPress={() => { setSince(0); setWord(''); }} />
    </View>
  );
}

export function PickupsSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const [data] = useState(() => FocusGuard.pickups());
  const sessions = useStore((s) => s.sessions);
  const hourly = useOption('pickups', 'hourlyChart', true);
  const start = new Date().setHours(0, 0, 0, 0);
  const focus = sessions.filter((s) => s.startedAt >= start).reduce((a, s) => a + s.minutes, 0);
  if (!data) return <FullSheet title="Phone use" onClose={onClose}><Text style={{ color: t.muted }}>Allow Usage access for FocusFlow to see today’s numbers.</Text></FullSheet>;
  const phone = data.apps.reduce((a, x) => a + x.minutes, 0);
  const peak = data.byHour.indexOf(Math.max(...data.byHour));
  return (
    <FullSheet title="Phone use today" onClose={onClose}>
      <Card><Text style={{ color: t.primary, fontSize: 30, fontWeight: '800' }}>{data.pickups}</Text><Text style={{ color: t.muted }}>pickups{data.pickups ? `, most around ${peak}:00` : ''}</Text></Card>
      {hourly && data.pickups ? (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 60, gap: 2 }} accessibilityLabel={`Most pickups around ${peak}:00`}>
            {data.byHour.map((n, h) => <View key={h} style={{ flex: 1, height: Math.max(2, (n / data.byHour[peak]) * 60), backgroundColor: h === peak ? t.primary : t.primarySoft, borderRadius: 2 }} />)}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>{['0:00', '12:00', '23:00'].map((x) => <Text key={x} style={{ color: t.muted, fontSize: 10.5 }}>{x}</Text>)}</View>
        </Card>
      ) : null}
      <Card><Text style={{ color: t.text, fontWeight: '700' }}>Focus {focus} min · other apps {phone} min</Text></Card>
      {data.apps.slice(0, 8).map((a) => (
        <Card key={a.pkg}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><AppIcon pkg={a.pkg} size={28} /><Text style={{ color: t.text, flex: 1 }} numberOfLines={1}>{a.name}</Text><Text style={{ color: t.muted }}>{a.minutes} min</Text></View></Card>
      ))}
    </FullSheet>
  );
}

export function ExportSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const { sessions, tasks } = useStore();
  const [msg, setMsg] = useState('');
  const rows = () => [['Date', 'Time', 'Subject', 'Minutes'], ...sessions.map((s) => { const d = new Date(s.startedAt); return [d.toLocaleDateString(), d.toLocaleTimeString(), s.subjectTag ?? '', s.minutes]; })];
  const share = async (name: string, content: string, mime: string) => {
    try { if (!(await FocusGuard.shareFile(name, content, mime))) setMsg('Sharing needs the installed app.'); else setMsg(''); }
    catch (e) { setMsg((e as Error).message); }
  };
  const report = () => [`FocusFlow report, ${new Date().toLocaleDateString()}`, '', `Sessions: ${sessions.length}`, `Focus minutes: ${sessions.reduce((a, s) => a + s.minutes, 0)}`,
    `Tasks done: ${tasks.filter((x) => x.isCompleted).length} of ${tasks.length}`, '', ...rows().slice(-200).map((r) => r.join('   '))].join('\n');
  return (
    <FullSheet title="Export" onClose={onClose}>
      <Card><Button label="Study log (CSV)" onPress={() => { void share('focusflow-log.csv', csv(rows()), 'text/csv'); }} /></Card>
      <Card><Button label="Tasks (CSV)" onPress={() => { void share('focusflow-tasks.csv', csv([['Title', 'Subject', 'Due', 'Done'], ...tasks.map((x) => [x.title, x.subjectTag, x.dueDate ?? '', x.isCompleted ? 'yes' : 'no'])]), 'text/csv'); }} /></Card>
      <Card><Button label="Summary (PDF)" onPress={() => { void share('focusflow-report.pdf', report(), 'application/pdf'); }} /></Card>
      <Card><Button label="Backup copy (JSON)" onPress={() => { void share('focusflow-backup.json', JSON.stringify({ at: new Date().toISOString(), sessions, tasks, extras: useExtras.getState() }), 'application/json'); }} /></Card>
      {msg ? <Text style={{ color: t.danger, marginTop: 10 }}>{msg}</Text> : null}
      <Text style={{ color: t.muted, fontSize: 12, marginTop: 10 }}>The backup is a copy to keep. The app can’t restore from it yet; use cloud sync to move phones.</Text>
    </FullSheet>
  );
}

const PALETTE_NAMES: [PaletteName, string][] = [['default', 'FocusFlow'], ['amoled', 'AMOLED black'], ['forest', 'Forest'], ['paper', 'Warm paper'], ['mono', 'Minimal mono']];

export function ThemesSheet({ onClose }: { onClose: () => void }) {
  const palette = useExtras((s) => s.palette);
  return (
    <FullSheet title="Themes" onClose={onClose}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{PALETTE_NAMES.map(([k, name]) => <Chip key={k} label={name} selected={palette === k} onPress={() => useExtras.setState({ palette: k })} />)}</View>
    </FullSheet>
  );
}

export function GrayscaleSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const on = useExtras((s) => s.grayscale);
  const [allowed] = useState(() => FocusGuard.canGrayscale());
  const command = `adb shell pm grant ${FocusGuard.packageName()} android.permission.WRITE_SECURE_SETTINGS`;
  return (
    <FullSheet title="Grayscale focus" onClose={onClose}>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text style={{ color: t.text, flex: 1 }}>Turn the screen grey while a focus session runs</Text>
          <Switch value={on && allowed} disabled={!allowed} onValueChange={(v) => { useExtras.setState({ grayscale: v }); }} trackColor={{ true: t.primary }} />
        </View>
      </Card>
      {!allowed ? (
        <Card>
          <Text style={{ color: t.muted, lineHeight: 20 }}>Android doesn’t let an app change screen colour by itself. To allow it once, connect the phone to a computer with USB debugging on and run:</Text>
          <Text selectable style={{ color: t.text, marginTop: 8, fontSize: 12.5 }}>{command}</Text>
        </Card>
      ) : null}
    </FullSheet>
  );
}
