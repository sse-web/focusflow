import PluginSlot from '../components/PluginSlot';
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
import Chip from '../components/Chip';
import AppsSheet from '../components/AppsSheet';
import { useT } from '../i18n';
import ScheduleEditor, { dayLabel, hm } from '../components/ScheduleEditor';

/** FocusFlow 4.0 Beta UI — Obsidian Shield Command Center with Bento Cards. */
export default function BetaShieldScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const sh = useShield();
  const timer = useTimer();
  const locked = sh.strict && focusActive(timer);
  const [usage, setUsage] = useState(FocusGuard.hasUsageAccess());
  const [overlay, setOverlay] = useState(FocusGuard.hasOverlayPermission());
  const [admin, setAdmin] = useState(FocusGuard.isDeviceAdmin());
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
      setUsage(u); setOverlay(o); setAdmin(FocusGuard.isDeviceAdmin());
      if (u && o) FocusGuard.start();
    };
    check();
    const id = setInterval(check, 1500);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') check(); });
    return () => { clearInterval(id); sub.remove(); };
  }, []);

  const card = { backgroundColor: t.card, borderColor: t.border };
  const muted = { color: t.muted, fontSize: 12.5 };

  const Perm = ({ ok, title, why, onPress }: { ok: boolean; title: string; why: string; onPress: () => void }) => (
    <View style={styles.perm}>
      <Ionicons name={ok ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={ok ? t.ok : t.muted} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.text, fontWeight: '700' }}>{title}</Text>
        <Text style={muted}>{why}</Text>
      </View>
      {!ok ? <Pressable onPress={onPress} style={[styles.allow, { backgroundColor: t.primary }]}><Text style={{ color: t.onPrimary, fontWeight: '700' }}>{tr('shield.allow')}</Text></Pressable> : null}
    </View>
  );

  return (
    <ScrollView
      style={{ backgroundColor: t.bg }}
      contentContainerStyle={{ padding: 18, paddingTop: insets.top + 12, paddingBottom: 112 + insets.bottom }}
    >
      <PluginSlot name="shield.header" />

      <View style={styles.topRow}>
        <Text style={[styles.h, { color: t.text }]}>{tr('tab.shield')}</Text>
        <View style={[styles.badge, { backgroundColor: sh.enabled ? 'rgba(16,185,129,0.16)' : t.card, borderColor: sh.enabled ? t.ok : t.border }]}>
          <View style={[styles.dot, { backgroundColor: sh.enabled ? t.ok : t.muted }]} />
          <Text style={{ color: sh.enabled ? t.ok : t.muted, fontSize: 11.5, fontWeight: '800' }}>
            {sh.enabled ? 'PROTECTING' : 'PAUSED'}
          </Text>
        </View>
      </View>

      {/* Master Hero Shield Card */}
      <View style={[styles.hero, { backgroundColor: t.card, borderColor: sh.enabled ? t.primary : t.border }]}>
        <View style={[styles.shieldIcon, { backgroundColor: t.primarySoft }]}>
          <Ionicons name="shield-checkmark" size={26} color={t.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.text, fontSize: 18, fontWeight: '800' }}>{sh.enabled ? tr('shield.on') : tr('shield.off')}</Text>
          <Text style={{ color: t.muted, fontSize: 12.5, marginTop: 3 }}>
            {sh.mode === 'BLOCK_SELECTED' ? `${sh.blocked.length} blocked apps` : `${sh.allowed.length} allowed apps`} · {tr('shield.blockDuring')}
          </Text>
        </View>
        <Switch value={sh.enabled} onValueChange={(v) => sh.update({ enabled: v })} disabled={locked} trackColor={{ true: t.primary }} />
      </View>

      {/* 2-Column Bento Quick Controls: Strict Lock + Insights */}
      <View style={styles.bentoGrid}>
        <View style={[styles.bentoTile, card]}>
          <View style={styles.tileTop}>
            <View style={[styles.miniIcon, { backgroundColor: t.primarySoft }]}><Ionicons name="lock-closed" size={16} color={t.primary} /></View>
            <Switch value={sh.strict} onValueChange={(v) => sh.update({ strict: v })} disabled={locked} trackColor={{ true: t.primary }} />
          </View>
          <Text style={{ color: t.text, fontWeight: '800', fontSize: 14.5, marginTop: 10 }}>{tr('shield.strict')}</Text>
          <Text style={{ color: t.muted, fontSize: 12, marginTop: 2 }} numberOfLines={2}>{tr('shield.lockSessions')}</Text>
        </View>

        <Pressable onPress={() => FocusGuard.available && setInsights(true)} accessibilityRole="button" style={[styles.bentoTile, card]}>
          <View style={styles.tileTop}>
            <View style={[styles.miniIcon, { backgroundColor: 'rgba(16,185,129,0.16)' }]}><Ionicons name="bar-chart" size={16} color={t.ok} /></View>
            <Ionicons name="arrow-up-outline" size={16} color={t.muted} style={{ transform: [{ rotate: '45deg' }] }} />
          </View>
          <Text style={{ color: t.text, fontWeight: '800', fontSize: 14.5, marginTop: 10 }}>{tr('shield.insights')}</Text>
          <Text style={{ color: t.muted, fontSize: 12, marginTop: 2 }} numberOfLines={2}>
            {week.total ? tr('shield.tries').replace('{n}', String(week.total)) : tr('shield.insightsHint')}
          </Text>
        </Pressable>
      </View>

      {/* Permissions Bento Card */}
      {!FocusGuard.available ? (
        <View style={[styles.sectionCard, card]}><Text style={{ color: t.text }}>{tr('shield.expoGo')}</Text></View>
      ) : (!ready || !admin) ? (
        <View style={[styles.sectionCard, card]}>
          <Text style={{ color: t.text, fontWeight: '800', marginBottom: 6 }}>{ready ? 'Uninstall Protection' : tr('shield.blockingOff')}</Text>
          <Text style={[muted, { marginBottom: 8 }]}>{ready ? 'Stop uninstalling FocusFlow from the home screen icon.' : tr('shield.needPerms')}</Text>
          <Perm ok={usage} title={tr('shield.usage')} why={tr('shield.usageWhy')} onPress={FocusGuard.openUsageAccessSettings} />
          <Perm ok={overlay} title={tr('shield.overlay')} why={tr('shield.overlayWhy')} onPress={FocusGuard.openOverlaySettings} />
          <Perm ok={admin} title="Uninstall protection" why="Blocks uninstalling FocusFlow by long-pressing the app icon." onPress={FocusGuard.requestDeviceAdmin} />
        </View>
      ) : null}

      {/* Profiles & Block Mode Bento Card */}
      <View style={[styles.sectionCard, card]}>
        <Text style={[styles.secLabel, { color: t.muted }]}>{tr('shield.profile').toUpperCase()}</Text>
        <View style={styles.wrap}>
          {sh.profiles.map((p) => (
            <Chip key={p.id} label={p.name} selected={p.id === sh.activeProfileId} disabled={locked}
              onPress={() => sh.switchProfile(p.id)} onLongPress={() => { if (!locked && p.id !== sh.activeProfileId) sh.removeProfile(p.id); }} />
          ))}
          <Chip label={tr('shield.new')} disabled={locked} onPress={() => setNaming(true)} />
        </View>

        <Text style={[styles.secLabel, { color: t.muted, marginTop: 14 }]}>{tr('shield.mode').toUpperCase()}</Text>
        <View style={styles.wrap}>
          <Chip label={tr('shield.modeAllow')} selected={sh.mode === 'ALLOW_ONLY'} disabled={locked} onPress={() => sh.update({ mode: 'ALLOW_ONLY' })} />
          <Chip label={tr('shield.modeBlock')} selected={sh.mode === 'BLOCK_SELECTED'} disabled={locked} onPress={() => sh.update({ mode: 'BLOCK_SELECTED' })} />
        </View>

        {sh.mode === 'ALLOW_ONLY' ? (
          <>
            <Text style={muted}>{tr('shield.alwaysAllowed')}</Text>
            <Pressable disabled={locked} onPress={() => setPicker('allow')} style={[styles.pillBtn, { backgroundColor: t.primarySoft, opacity: locked ? 0.4 : 1 }]}>
              <Text style={{ color: t.primary, fontWeight: '700' }}>{tr('shield.alsoAllow').replace('{n}', String(sh.allowed.length))}</Text>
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
            <Pressable disabled={locked} onPress={() => setPicker('block')} style={[styles.pillBtn, { backgroundColor: t.primarySoft, opacity: locked ? 0.4 : 1 }]}>
              <Text style={{ color: t.primary, fontWeight: '700' }}>{tr('shield.chooseMore').replace('{n}', String(sh.blocked.length))}</Text>
            </Pressable>
          </>
        )}
      </View>

      {/* Unlock Friction Bento Card */}
      <View style={[styles.sectionCard, card]}>
        <Text style={[styles.secLabel, { color: t.muted }]}>{tr('shield.unlocking').toUpperCase()}</Text>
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
      </View>

      {/* Schedules Bento Card */}
      <View style={[styles.sectionCard, card]}>
        <View style={styles.secTop}>
          <Text style={[styles.secLabel, { color: t.muted, marginBottom: 0 }]}>{tr('shield.schedules').toUpperCase()}</Text>
          <Pressable onPress={() => setEditing({ s: null })} style={[styles.smallPill, { backgroundColor: t.primarySoft }]}>
            <Text style={{ color: t.primary, fontSize: 12, fontWeight: '800' }}>+ {tr('shield.addSchedule')}</Text>
          </Pressable>
        </View>
        {sh.schedules.length === 0 ? <Text style={[muted, { marginTop: 6 }]}>{tr('shield.schedulesDesc')}</Text> : null}
        {sh.schedules.map((s) => (
          <View key={s.id} style={[styles.line, { borderTopWidth: StyleSheet.hairlineWidth, borderColor: t.border, marginTop: 8 }]}>
            <Pressable style={{ flex: 1 }} onPress={() => setEditing({ s })}>
              <Text style={{ color: t.text, fontWeight: '700' }}>{s.name}</Text>
              <Text style={muted}>{dayLabel(s.days)} · {hm(s.startMin)}–{hm(s.endMin)}</Text>
            </Pressable>
            <Switch value={s.enabled} onValueChange={(v) => sh.upsertSchedule({ ...s, enabled: v })} trackColor={{ true: t.primary }} />
            <Pressable onPress={() => sh.removeSchedule(s.id)} hitSlop={8} accessibilityLabel={tr('shield.delSchedule')} style={{ padding: 6 }}>
              <Ionicons name="trash-outline" size={18} color={t.muted} />
            </Pressable>
          </View>
        ))}
      </View>

      <PluginSlot name="shield.sections" ctx={{ locked }} />

      {/* Bedtime Wind-Down Bento Card */}
      <View style={[styles.sectionCard, card]}>
        <View style={styles.line}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={{ color: t.text, fontWeight: '800', fontSize: 15 }}>{tr('shield.bedtime')}</Text>
            <Text style={muted}>{tr('shield.overnightDesc')}</Text>
          </View>
          <Switch value={bt.on} onValueChange={(v) => sh.update({ bedtime: { ...bt, on: v } })} trackColor={{ true: t.primary }} />
        </View>
        {bt.on ? (
          <>
            <View style={[styles.wrap, { marginTop: 8 }]}>
              <Pressable onPress={() => pickBed('startMin')} style={[styles.pillBtn, { backgroundColor: t.primarySoft, marginRight: 8 }]}>
                <Text style={{ color: t.primary, fontWeight: '700' }}>{tr('shield.starts').replace('{t}', hm(bt.startMin))}</Text>
              </Pressable>
              <Pressable onPress={() => pickBed('endMin')} style={[styles.pillBtn, { backgroundColor: t.primarySoft }]}>
                <Text style={{ color: t.primary, fontWeight: '700' }}>{tr('shield.ends').replace('{t}', hm(bt.endMin))}</Text>
              </Pressable>
            </View>
            <Text style={[muted, { marginTop: 10, marginBottom: 6 }]}>{tr('shield.windDown')}</Text>
            <View style={styles.wrap}>
              {[0, 15, 30, 45, 60].map((m) => (
                <Chip key={m} label={m === 0 ? tr('shield.offShort') : tr('shield.minBefore').replace('{n}', String(m))} selected={bt.windDownMin === m} onPress={() => sh.update({ bedtime: { ...bt, windDownMin: m } })} />
              ))}
            </View>
          </>
        ) : null}
      </View>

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
      {naming ? <NamePrompt title={tr('shield.newProfile')} onClose={() => setNaming(false)} onSave={(n) => { sh.addProfile(n); setNaming(false); }} /> : null}
      {editing ? <ScheduleEditor initial={editing.s} onClose={() => setEditing(null)} onSave={(s) => { sh.upsertSchedule(s); setEditing(null); }} /> : null}
      <PluginSlot name="shield.footer" />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  h: { fontSize: 28, fontWeight: '800', letterSpacing: -0.6 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1.2, borderRadius: 26, padding: 18 },
  shieldIcon: { width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  bentoGrid: { flexDirection: 'row', gap: 10, marginTop: 12 },
  bentoTile: { flex: 1, borderWidth: 1, borderRadius: 22, padding: 15 },
  tileTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  miniIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  sectionCard: { borderWidth: 1, borderRadius: 22, padding: 16, marginTop: 12 },
  secTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  secLabel: { fontSize: 11.5, fontWeight: '800', letterSpacing: 1, marginBottom: 8 },
  smallPill: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999 },
  pillBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, marginTop: 8, alignSelf: 'flex-start' },
  perm: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  allow: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  line: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
});
