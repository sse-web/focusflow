import PluginNotice from '../components/PluginNotice';
import { isFull } from '../edition';
import { useSettings } from '../settings';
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
import Chip from '../components/Chip';
import AppsSheet from '../components/AppsSheet';
import { useT } from '../i18n';
import AppTimerSheet from '../components/AppTimerSheet';
import StudySection from '../components/StudySection';
import ScrollLimitCard from '../components/ScrollLimitCard';
import ScheduleEditor, { dayLabel, hm } from '../components/ScheduleEditor';

export default function ShieldScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const sh = useShield();
  const timer = useTimer();
  const locked = sh.strict && focusActive(timer);
  const modules = useSettings((x) => x.modules);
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
  const [timers, setTimers] = useState(false);
  const timersOn = sh.appTimers.filter((r) => r.enabled).length;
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
      {!ok ? <Pressable onPress={onPress} style={[styles.allow, { backgroundColor: t.primary }]}><Text style={{ color: t.onPrimary, fontWeight: '700' }}>{tr('shield.allow')}</Text></Pressable> : null}
    </View>
  );

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 8, paddingBottom: 40 }}>
      <Text style={[styles.h, { color: t.text }]}>{tr('tab.shield')}</Text>

      {!FocusGuard.available ? (
        <View style={card}><Text style={{ color: t.text }}>{tr('shield.expoGo')}</Text></View>
      ) : (
        <View style={card}>
          <Text style={{ color: t.text, fontWeight: '700', marginBottom: 6 }}>{ready ? `🛡 ${focusActive(timer) ? tr('shield.blockingNow') : tr('shield.ready')}` : tr('shield.blockingOff')}</Text>
          {!ready ? <Text style={[muted, { marginBottom: 8 }]}>{tr('shield.needPerms')}</Text> : <Text style={muted}>{tr('shield.blockedWhen')}</Text>}
          <Perm ok={usage} title={tr('shield.usage')} why={tr('shield.usageWhy')} onPress={FocusGuard.openUsageAccessSettings} />
          <Perm ok={overlay} title={tr('shield.overlay')} why={tr('shield.overlayWhy')} onPress={FocusGuard.openOverlaySettings} />
        </View>
      )}

      <View style={[styles.hero, { backgroundColor: t.primarySoft, borderColor: t.primary }]}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.text, fontSize: 18, fontWeight: '700' }}>{sh.enabled ? tr('shield.on') : tr('shield.off')}</Text>
          <Text style={{ color: t.muted, fontSize: 13, marginTop: 3 }}>{tr('shield.blockDuring')}</Text>
        </View>
        <Switch value={sh.enabled} onValueChange={(v) => sh.update({ enabled: v })} disabled={locked} trackColor={{ true: t.primary }} />
      </View>

      {FocusGuard.available ? (
        <Pressable onPress={() => setInsights(true)} accessibilityRole="button" style={[styles.insight, { backgroundColor: t.card, borderColor: t.border }]}>
          <View style={[styles.iconBox, { backgroundColor: t.primarySoft }]}><Ionicons name="bar-chart-outline" size={20} color={t.primary} /></View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.text, fontWeight: '700' }}>{tr('shield.insights')}</Text>
            <Text style={muted}>{week.total ? tr('shield.tries').replace('{n}', String(week.total)) : tr('shield.insightsHint')}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={t.muted} />
        </Pressable>
      ) : null}

      <Text style={[styles.label, { color: t.muted }]}>{tr('shield.profile')}</Text>
      <View style={styles.wrap}>
        {sh.profiles.map((p) => (
          <Chip key={p.id} label={p.name} selected={p.id === sh.activeProfileId} disabled={locked}
            onPress={() => sh.switchProfile(p.id)} onLongPress={() => { if (!locked && p.id !== sh.activeProfileId) sh.removeProfile(p.id); }} />
        ))}
        <Chip label={tr('shield.new')} disabled={locked} onPress={() => setNaming(true)} />
      </View>
      <Text style={muted}>{tr('shield.profileHint')}</Text>

      <Text style={[styles.label, { color: t.muted }]}>{tr('shield.mode')}</Text>
      <View style={styles.wrap}>
        <Chip label={tr('shield.modeAllow')} selected={sh.mode === 'ALLOW_ONLY'} disabled={locked} onPress={() => sh.update({ mode: 'ALLOW_ONLY' })} />
        <Chip label={tr('shield.modeBlock')} selected={sh.mode === 'BLOCK_SELECTED'} disabled={locked} onPress={() => sh.update({ mode: 'BLOCK_SELECTED' })} />
      </View>

      {sh.mode === 'ALLOW_ONLY' ? (
        <>
          <Text style={muted}>{tr('shield.alwaysAllowed')}</Text>
          <Pressable disabled={locked} onPress={() => setPicker('allow')} style={[styles.outline, { borderColor: t.border, opacity: locked ? 0.4 : 1 }]}>
            <Text style={{ color: t.text }}>{tr('shield.alsoAllow').replace('{n}', String(sh.allowed.length))}</Text>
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
            <Text style={{ color: t.text }}>{tr('shield.chooseMore').replace('{n}', String(sh.blocked.length))}</Text>
          </Pressable>
        </>
      )}

      <Text style={[styles.label, { color: t.muted }]}>{tr('shield.strict')}</Text>
      <View style={styles.line}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={{ color: t.text }}>{tr('shield.lockSessions')}</Text>
          <Text style={muted}>{tr('shield.lockDesc')}</Text>
        </View>
        <Switch value={sh.strict} onValueChange={(v) => sh.update({ strict: v })} disabled={locked} trackColor={{ true: t.primary }} />
      </View>

      <Text style={[styles.label, { color: t.muted }]}>{tr('shield.unlocking')}</Text>
      <Segmented
        items={[{ key: 'off', label: tr('shield.unlockOff') }, { key: 'wait', label: tr('shield.unlockWait') }, { key: 'phrase', label: tr('shield.unlockPhrase') }]}
        value={sh.unlockMode} disabled={locked} onChange={(m) => sh.update({ unlockMode: m })}
      />
      <Text style={[muted, { marginTop: 8 }]}>
        {sh.unlockMode === 'off' ? tr('shield.unlockNone') : tr('shield.unlockSome')} {tr('shield.strictWins')}
      </Text>
      {sh.unlockMode !== 'off' ? (
        <View style={[styles.wrap, { marginTop: 8 }]}>
          {[5, 10, 15].map((m) => <Chip key={m} label={tr('shield.min').replace('{n}', String(m))} selected={sh.unlockMinutes === m} disabled={locked} onPress={() => sh.update({ unlockMinutes: m })} />)}
        </View>
      ) : null}

      <Text style={[styles.label, { color: t.muted }]}>{tr('shield.schedules')}</Text>
      <Text style={muted}>{tr('shield.schedulesDesc')}</Text>
      {sh.schedules.map((s) => (
        <View key={s.id} style={[styles.line, { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: t.border }]}>
          <Pressable style={{ flex: 1 }} onPress={() => setEditing({ s })}>
            <Text style={{ color: t.text }}>{s.name}</Text>
            <Text style={muted}>{dayLabel(s.days)} · {hm(s.startMin)}–{hm(s.endMin)}</Text>
          </Pressable>
          <Switch value={s.enabled} onValueChange={(v) => sh.upsertSchedule({ ...s, enabled: v })} trackColor={{ true: t.primary }} />
          <Pressable onPress={() => sh.removeSchedule(s.id)} hitSlop={8} accessibilityLabel={tr('shield.delSchedule')} style={{ padding: 8 }}>
            <Ionicons name="trash-outline" size={20} color={t.muted} />
          </Pressable>
        </View>
      ))}
      <Pressable onPress={() => setEditing({ s: null })} style={[styles.outline, { borderColor: t.border }]}><Text style={{ color: t.text }}>{tr('shield.addSchedule')}</Text></Pressable>

      {modules.timers ? (
        <>
          <PluginNotice id="timelock" />
      <Text style={[styles.label, { color: t.muted }]}>{tr('timer.title')}</Text>
      <Pressable onPress={() => setTimers(true)} accessibilityRole="button" style={[styles.insight, { backgroundColor: t.card, borderColor: t.border, marginTop: 0 }]}>
        <View style={[styles.iconBox, { backgroundColor: t.primarySoft }]}><Ionicons name="hourglass-outline" size={20} color={t.primary} /></View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.text, fontWeight: '700' }}>{tr('timer.title')}</Text>
          <Text style={muted}>{timersOn ? tr('timer.count').replace('{n}', String(timersOn)) : tr('timer.desc')}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={t.muted} />
      </Pressable>
        </>
      ) : null}

      {isFull ? <StudySection locked={locked} /> : null}
      {isFull ? <ScrollLimitCard locked={locked} /> : null}

      {isFull && FocusGuard.available ? <WebBlockSection locked={locked} focusLocked={locked} /> : null}

      <Text style={[styles.label, { color: t.muted }]}>{tr('shield.bedtime')}</Text>
      <View style={styles.line}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={{ color: t.text }}>{tr('shield.overnight')}</Text>
          <Text style={muted}>{tr('shield.overnightDesc')}</Text>
        </View>
        <Switch value={bt.on} onValueChange={(v) => sh.update({ bedtime: { ...bt, on: v } })} trackColor={{ true: t.primary }} />
      </View>
      {bt.on ? (
        <>
          <View style={styles.wrap}>
            <Pressable onPress={() => pickBed('startMin')} style={[styles.outline, { borderColor: t.border, marginRight: 8 }]}><Text style={{ color: t.text }}>{tr('shield.starts').replace('{t}', hm(bt.startMin))}</Text></Pressable>
            <Pressable onPress={() => pickBed('endMin')} style={[styles.outline, { borderColor: t.border }]}><Text style={{ color: t.text }}>{tr('shield.ends').replace('{t}', hm(bt.endMin))}</Text></Pressable>
          </View>
          <Text style={[muted, { marginTop: 10, marginBottom: 6 }]}>{tr('shield.windDown')}</Text>
          <View style={styles.wrap}>
            {[0, 15, 30, 45, 60].map((m) => <Chip key={m} label={m === 0 ? tr('shield.offShort') : tr('shield.minBefore').replace('{n}', String(m))} selected={bt.windDownMin === m} onPress={() => sh.update({ bedtime: { ...bt, windDownMin: m } })} />)}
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
      {timers ? <AppTimerSheet locked={locked} onClose={() => setTimers(false)} /> : null}
      {insights ? <InsightsSheet events={events} onClose={() => setInsights(false)} /> : null}
      {naming ? <NamePrompt title={tr('shield.newProfile')} onClose={() => setNaming(false)} onSave={(n) => { sh.addProfile(n); setNaming(false); }} /> : null}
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
