import React, { useEffect, useMemo, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { FocusGuard } from '../../modules/focus-guard';
import { PRESETS, Schedule, useShield } from '../shield';
import { focusActive, useTimer } from '../timer';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useTheme } from '../theme';
import { summarize, useBlockEvents } from '../insights';
import Segmented from '../components/Segmented';
import NamePrompt from '../components/NamePrompt';
import InsightsSheet from '../components/InsightsSheet';
import WebBlockSection from '../components/WebBlockSection';
import { isFull } from '../edition';
import Chip from '../components/Chip';
import AppsSheet from '../components/AppsSheet';
import { useT } from '../i18n';
import ScheduleEditor, { dayLabel, hm } from '../components/ScheduleEditor';

export default function ShieldScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const sh = useShield();
  const timer = useTimer();
  const locked = sh.strict && focusActive(timer);
  const [usage, setUsage] = useState(FocusGuard.hasUsageAccess());
  const [overlay, setOverlay] = useState(FocusGuard.hasOverlayPermission());
  const tr = useT();
  const [picker, setPicker] = useState<'allow' | 'block' | null>(null);
  const [editing, setEditing] = useState<{ s: Schedule | null } | null>(null);
  const ready = usage && overlay;
  const events = useBlockEvents();
  const week = useMemo(() => summarize(events), [events]);
  const [insights, setInsights] = useState(false);
  const [naming, setNaming] = useState(false);
  const bt = sh.bedtime;
  const pickBed = (key: 'startMin' | 'endMin') => DateTimePickerAndroid.open({
    value: new Date(2000, 0, 1, Math.floor(bt[key] / 60), bt[key] % 60), mode: 'time', is24Hour: true,
    onChange: (e, d) => { if (e.type === 'set' && d) sh.update({ bedtime: { ...bt, [key]: d.getHours() * 60 + d.getMinutes() } }); },
  });

  useEffect(() => {
    const check = () => {
      const u = FocusGuard.hasUsageAccess(), o = FocusGuard.hasOverlayPermission();
      setUsage(u); setOverlay(o);
      if (u && o) FocusGuard.start();
    };
    check();
    const id = setInterval(check, 1500);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') check(); });
    return () => { clearInterval(id); sub.remove(); };
  }, []);

  const card = [styles.card, { backgroundColor: t.card, borderColor: t.border }];
  const muted = { color: t.muted, fontSize: 12.5 };
  const Perm = ({ ok, title, why, onPress }: { ok: boolean; title: string; why: string; onPress: () => void }) => (
    <View style={styles.perm}>
      <Ionicons name={ok ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={ok ? t.ok : t.muted} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.text, fontWeight: '600' }}>{title}</Text>
        <Text style={muted}>{why}</Text>
      </View>
      {!ok ? <Pressable onPress={onPress} style={[styles.allow, { backgroundColor: t.primary }]}><Text style={{ color: t.onPrimary, fontWeight: '700' }}>Allow</Text></Pressable> : null}
    </View>
  );

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 8, paddingBottom: 40 }}>
      <Text style={[styles.h, { color: t.text }]}>Shield</Text>

      {!FocusGuard.available ? (
        <View style={card}><Text style={{ color: t.text }}>Blocking needs the installed FocusFlow app. It can't run in Expo Go.</Text></View>
      ) : (
        <View style={card}>
          <Text style={{ color: t.text, fontWeight: '700', marginBottom: 6 }}>{ready ? (focusActive(timer) ? '🛡 Blocking now' : '🛡 Ready') : 'Blocking is off'}</Text>
          {!ready ? <Text style={[muted, { marginBottom: 8 }]}>Blocking needs two permissions first.</Text> : <Text style={muted}>Apps are blocked during focus sessions and schedules.</Text>}
          <Perm ok={usage} title="Usage access" why="Lets FocusFlow see which app is open." onPress={FocusGuard.openUsageAccessSettings} />
          <Perm ok={overlay} title="Display over other apps" why="Lets FocusFlow show the block screen." onPress={FocusGuard.openOverlaySettings} />
        </View>
      )}

      <View style={[styles.hero, { backgroundColor: t.primarySoft, borderColor: t.primary }]}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.text, fontSize: 18, fontWeight: '700' }}>{sh.enabled ? 'Shield is on' : 'Shield is off'}</Text>
          <Text style={{ color: t.muted, fontSize: 13, marginTop: 3 }}>Block apps during focus</Text>
        </View>
        <Switch value={sh.enabled} onValueChange={(v) => sh.update({ enabled: v })} disabled={locked} trackColor={{ true: t.primary }} />
      </View>

      {FocusGuard.available ? (
        <Pressable onPress={() => setInsights(true)} accessibilityRole="button" style={[styles.insight, { backgroundColor: t.card, borderColor: t.border }]}>
          <View style={[styles.iconBox, { backgroundColor: t.primarySoft }]}><Ionicons name="bar-chart-outline" size={20} color={t.primary} /></View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.text, fontWeight: '700' }}>Usage insights</Text>
            <Text style={muted}>{week.total ? `${week.total} blocked tries in the last 7 days` : 'See which apps tempt you most'}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={t.muted} />
        </Pressable>
      ) : null}

      <Text style={[styles.label, { color: t.muted }]}>Profile</Text>
      <View style={styles.wrap}>
        {sh.profiles.map((p) => (
          <Chip key={p.id} label={p.name} selected={p.id === sh.activeProfileId} disabled={locked}
            onPress={() => sh.switchProfile(p.id)} onLongPress={() => { if (!locked && p.id !== sh.activeProfileId) sh.removeProfile(p.id); }} />
        ))}
        <Chip label="+ New" disabled={locked} onPress={() => setNaming(true)} />
      </View>
      <Text style={muted}>Each profile keeps its own apps and schedules. Hold a profile to delete it.</Text>

      <Text style={[styles.label, { color: t.muted }]}>Mode</Text>
      <View style={styles.wrap}>
        <Chip label="Block everything except allowed" selected={sh.mode === 'ALLOW_ONLY'} disabled={locked} onPress={() => sh.update({ mode: 'ALLOW_ONLY' })} />
        <Chip label="Block selected apps" selected={sh.mode === 'BLOCK_SELECTED'} disabled={locked} onPress={() => sh.update({ mode: 'BLOCK_SELECTED' })} />
      </View>

      {sh.mode === 'ALLOW_ONLY' ? (
        <>
          <Text style={muted}>Always allowed: FocusFlow, your home screen, phone, messages, maps and the keyboard.</Text>
          <Pressable disabled={locked} onPress={() => setPicker('allow')} style={[styles.outline, { borderColor: t.border, opacity: locked ? 0.4 : 1 }]}>
            <Text style={{ color: t.text }}>Also allow: {sh.allowed.length} app{sh.allowed.length === 1 ? '' : 's'}</Text>
          </Pressable>
        </>
      ) : (
        <>
          <View style={styles.wrap}>
            {PRESETS.map(([name, pkgs]) => {
              const on = pkgs.every((p) => sh.blocked.includes(p));
              return <Chip key={name} label={name} selected={on} disabled={locked}
                onPress={() => sh.update({ blocked: on ? sh.blocked.filter((p) => !pkgs.includes(p)) : [...new Set([...sh.blocked, ...pkgs])] })} />;
            })}
          </View>
          <Pressable disabled={locked} onPress={() => setPicker('block')} style={[styles.outline, { borderColor: t.border, opacity: locked ? 0.4 : 1 }]}>
            <Text style={{ color: t.text }}>Choose more apps ({sh.blocked.length} blocked)</Text>
          </Pressable>
        </>
      )}

      <Text style={[styles.label, { color: t.muted }]}>Strict mode</Text>
      <View style={styles.line}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={{ color: t.text }}>Lock focus sessions</Text>
          <Text style={muted}>While a session is active you can't pause, stop or finish early, and Settings is blocked so blocking can't be switched off.</Text>
        </View>
        <Switch value={sh.strict} onValueChange={(v) => sh.update({ strict: v })} disabled={locked} trackColor={{ true: t.primary }} />
      </View>

      <Text style={[styles.label, { color: t.muted }]}>Unlocking</Text>
      <Segmented
        items={[{ key: 'off', label: 'No unlock' }, { key: 'wait', label: 'Wait 10s' }, { key: 'phrase', label: 'Type phrase' }]}
        value={sh.unlockMode} disabled={locked} onChange={(m) => sh.update({ unlockMode: m })}
      />
      <Text style={[muted, { marginTop: 8 }]}>
        {sh.unlockMode === 'off' ? 'The block screen has no way through.' : 'The block screen shows "Need it? Unlock". A short wait or a typed phrase makes you stop and think first.'} Strict mode always wins: nothing unlocks during a locked session.
      </Text>
      {sh.unlockMode !== 'off' ? (
        <View style={[styles.wrap, { marginTop: 8 }]}>
          {[5, 10, 15].map((m) => <Chip key={m} label={`${m} min`} selected={sh.unlockMinutes === m} disabled={locked} onPress={() => sh.update({ unlockMinutes: m })} />)}
        </View>
      ) : null}

      <Text style={[styles.label, { color: t.muted }]}>Schedules</Text>
      <Text style={muted}>Blocks your selected apps at set times, even without a timer.</Text>
      {sh.schedules.map((s) => (
        <View key={s.id} style={[styles.line, { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: t.border }]}>
          <Pressable style={{ flex: 1 }} onPress={() => setEditing({ s })}>
            <Text style={{ color: t.text }}>{s.name}</Text>
            <Text style={muted}>{dayLabel(s.days)} · {hm(s.startMin)}–{hm(s.endMin)}</Text>
          </Pressable>
          <Switch value={s.enabled} onValueChange={(v) => sh.upsertSchedule({ ...s, enabled: v })} trackColor={{ true: t.primary }} />
          <Pressable onPress={() => sh.removeSchedule(s.id)} hitSlop={8} accessibilityLabel="Delete schedule" style={{ padding: 8 }}>
            <Ionicons name="trash-outline" size={20} color={t.muted} />
          </Pressable>
        </View>
      ))}
      <Pressable onPress={() => setEditing({ s: null })} style={[styles.outline, { borderColor: t.border }]}><Text style={{ color: t.text }}>Add schedule</Text></Pressable>

      {isFull && FocusGuard.available ? <WebBlockSection locked={locked} focusLocked={locked} /> : null}
      {!isFull ? <Text style={[muted, { marginTop: 16 }]}>{tr('web.lite')}</Text> : null}

      <Text style={[styles.label, { color: t.muted }]}>Bedtime mode</Text>
      <View style={styles.line}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={{ color: t.text }}>Block apps overnight</Text>
          <Text style={muted}>Uses the apps you block above, every night, with a wind-down reminder.</Text>
        </View>
        <Switch value={bt.on} onValueChange={(v) => sh.update({ bedtime: { ...bt, on: v } })} trackColor={{ true: t.primary }} />
      </View>
      {bt.on ? (
        <>
          <View style={styles.wrap}>
            <Pressable onPress={() => pickBed('startMin')} style={[styles.outline, { borderColor: t.border, marginRight: 8 }]}><Text style={{ color: t.text }}>Starts {hm(bt.startMin)}</Text></Pressable>
            <Pressable onPress={() => pickBed('endMin')} style={[styles.outline, { borderColor: t.border }]}><Text style={{ color: t.text }}>Ends {hm(bt.endMin)}</Text></Pressable>
          </View>
          <Text style={[muted, { marginTop: 10, marginBottom: 6 }]}>Wind-down reminder</Text>
          <View style={styles.wrap}>
            {[0, 15, 30, 45, 60].map((m) => <Chip key={m} label={m === 0 ? 'Off' : `${m} min before`} selected={bt.windDownMin === m} onPress={() => sh.update({ bedtime: { ...bt, windDownMin: m } })} />)}
          </View>
        </>
      ) : null}


      {picker ? (
        <AppsSheet
          title={picker === 'allow' ? tr('apps.allow') : tr('apps.block')}
          hint={picker === 'allow' ? tr('apps.hint.allow') : tr('apps.hint.block')}
          selected={picker === 'allow' ? sh.allowed : sh.blocked}
          onClose={() => setPicker(null)}
          onChange={(sel) => sh.update(picker === 'allow' ? { allowed: sel } : { blocked: sel })}
        />
      ) : null}
      {insights ? <InsightsSheet events={events} onClose={() => setInsights(false)} /> : null}
      {naming ? <NamePrompt title="New profile" onClose={() => setNaming(false)} onSave={(n) => { sh.addProfile(n); setNaming(false); }} /> : null}
      {editing ? <ScheduleEditor initial={editing.s} onClose={() => setEditing(null)} onSave={(s) => { sh.upsertSchedule(s); setEditing(null); }} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  h: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5, marginBottom: 14 },
  hero: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 22, padding: 18, marginTop: 12 },
  card: { borderWidth: 1, borderRadius: 20, padding: 14 },
  insight: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 20, padding: 14, marginTop: 12 },
  iconBox: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  perm: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  allow: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 9 },
  line: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  label: { fontSize: 13, fontWeight: '700', marginTop: 18, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 },
  outline: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 11, marginTop: 8, alignSelf: 'flex-start' },
});
