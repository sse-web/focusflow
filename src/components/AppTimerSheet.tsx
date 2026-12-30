import AppIcon from './AppIcon';
import { isFull } from '../edition';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { AppTimerState, FocusGuard } from '../../modules/focus-guard';
import { usePlugins } from '../plugins/bridge';
import { promptPlugin } from '../plugins/prompt';
import { useT } from '../i18n';
import { AppTimerRule, EDIT_MS, LOCK_MS, ruleEditable, stampRule, TIMER_WINDOWS, useShield } from '../shield';
import { R, useTheme } from '../theme';
import AppsSheet from './AppsSheet';
import Chip from './Chip';
import FullSheet from './FullSheet';

const STUDY_APPS = ['com.google.android.youtube', 'com.android.chrome', 'com.chrome.beta', 'com.chrome.dev', 'com.chrome.canary', 'org.mozilla.firefox', 'org.mozilla.firefox_beta',
  'org.mozilla.fenix', 'com.microsoft.emmx', 'com.brave.browser', 'com.opera.browser', 'com.opera.mini.native', 'com.sec.android.app.sbrowser', 'com.duckduckgo.mobile.android', 'com.vivaldi.browser', 'com.kiwibrowser.browser'];
const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

/** Per-app usage timers. A rule that is cooling down can't be changed or removed, so the cooldown can't be skipped from here. */
export default function AppTimerSheet({ locked, onClose }: { locked: boolean; onClose: () => void }) {
  const t = useTheme();
  const tr = useT();
  const rules = useShield((s) => s.appTimers);
  const enabled = useShield((s) => s.enabled);
  const update = useShield((s) => s.update);
  const [states, setStates] = useState<AppTimerState[]>(() => FocusGuard.getAppTimerStates());
  const [now, setNow] = useState(Date.now());
  const [names, setNames] = useState<Record<string, string>>({});
  const [picking, setPicking] = useState(false);
  const shieldReady = usePlugins().shield?.ready ?? false;
  const ready = FocusGuard.hasUsageAccess() && FocusGuard.hasOverlayPermission();
  const muted = { color: t.muted, fontSize: 12.5, lineHeight: 18 };

  useEffect(() => {
    FocusGuard.listApps().then((a) => setNames(Object.fromEntries(a.map((x) => [x.packageName, x.label])))).catch(() => {});
    const id = setInterval(() => { setStates(FocusGuard.getAppTimerStates()); setNow(Date.now()); }, 1000);
    return () => clearInterval(id);
  }, []);

  const cooling = (pkg: string) => (states.find((s) => s.pkg === pkg)?.cooldownUntil ?? 0) > now;
  const change = (pkg: string, patch: Partial<AppTimerRule>) => update({ appTimers: rules.map((r) => (r.pkg === pkg && ruleEditable(r) ? { ...stampRule(r), ...patch } : r)) });
  const pick = (selected: string[]) => {
    const keep = rules.filter((r) => selected.includes(r.pkg) || locked || cooling(r.pkg) || !ruleEditable(r));
    const added = selected.filter((p) => !rules.some((r) => r.pkg === p)).map((pkg) => ({ pkg, limitMin: 15, enabled: true, exemptStudy: false, since: Date.now() }));
    update({ appTimers: [...keep, ...added] });
  };

  return (
    <FullSheet title={tr('timer.title')} onClose={onClose}>
      <Text style={{ color: t.muted, lineHeight: 21 }}>{tr('timer.intro')}</Text>
      {!enabled || !ready ? <Text style={{ color: t.danger, marginTop: 10 }}>{tr('timer.needShield')}</Text> : null}

      {rules.map((r) => {
        const s = states.find((x) => x.pkg === r.pkg);
        const isCooling = cooling(r.pkg);
        const editable = ruleEditable(r, now);
        const fixed = locked || isCooling || !editable;
        const age = now - (r.since ?? 0);
        const wait = LOCK_MS - age;
        const used = s?.usedSec ?? 0;
        const status = isCooling && s
          ? tr('timer.cooling').replace('{n}', String(s.strikeCount)).replace('{t}', clock(s.cooldownUntil - now))
          : tr('timer.used').replace('{u}', clock(used * 1000)).replace('{l}', String(r.limitMin));
        return (
          <View key={r.pkg} style={[styles.card, { backgroundColor: t.card, borderColor: isCooling ? t.danger : t.border }]}>
            <View style={styles.row}>
              <View style={{ marginRight: 12 }}><AppIcon pkg={r.pkg} size={32} /></View>
              <Text style={{ color: t.text, fontWeight: '700', fontSize: 16, flex: 1 }} numberOfLines={1}>{names[r.pkg] ?? r.pkg}</Text>
              <Switch value={r.enabled} disabled={fixed} onValueChange={(v) => change(r.pkg, { enabled: v })} trackColor={{ true: t.primary }} />
            </View>
            <Text style={{ color: isCooling ? t.danger : t.muted, marginBottom: 6 }}>{status}{s?.studyPaused ? ` · ${tr('timer.studyPaused')}` : ''}</Text>
            <Text style={{ color: editable ? t.primary : t.muted, fontSize: 12.5, marginBottom: 6 }}>
              {!editable ? `Locked. You can change it in ${Math.floor(wait / 3600000)}h ${Math.ceil((wait % 3600000) / 60000)}m.`
                : age < EDIT_MS ? `You can edit or remove this for ${clock(EDIT_MS - age)}.` : 'Changing this locks it again after 5 minutes.'}
            </Text>
            <View style={[styles.track, { backgroundColor: t.primarySoft }]}>
              <View style={{ height: '100%', width: `${isCooling ? 100 : Math.min(100, (used / (r.limitMin * 60)) * 100)}%`, backgroundColor: isCooling ? t.danger : t.primary }} />
            </View>
            <View style={styles.wrap}>
              {TIMER_WINDOWS.map((m) => <Chip key={m} label={tr('shield.min').replace('{n}', String(m))} selected={r.limitMin === m} disabled={fixed} onPress={() => change(r.pkg, { limitMin: m })} />)}
            </View>
            {isFull && STUDY_APPS.includes(r.pkg) ? (
              <View style={styles.row}>
                <Text style={{ color: t.text, flex: 1 }}>{tr('timer.exempt')}</Text>
                <Switch value={r.exemptStudy} disabled={fixed} onValueChange={(v) => { if (v && !shieldReady) promptPlugin('Shield+'); else change(r.pkg, { exemptStudy: v }); }} trackColor={{ true: t.primary }} />
              </View>
            ) : null}
            <Pressable disabled={fixed} onPress={() => update({ appTimers: rules.filter((x) => x.pkg !== r.pkg) })} accessibilityRole="button" style={{ paddingTop: 10, opacity: fixed ? 0.4 : 1 }}>
              <Text style={{ color: t.danger, fontWeight: '600' }}>{tr('timer.remove')}</Text>
            </Pressable>
          </View>
        );
      })}

      <Pressable onPress={() => setPicking(true)} accessibilityRole="button" style={[styles.add, { backgroundColor: t.primary }]}>
        <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>{tr('timer.add')}</Text>
      </Pressable>

      {picking ? <AppsSheet title={tr('timer.add')} hint={tr('timer.addHint')} selected={rules.map((r) => r.pkg)} onChange={pick} onClose={() => setPicking(false)} /> : null}
    </FullSheet>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: R.card, padding: 16, marginTop: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', marginBottom: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  add: { height: 52, borderRadius: R.button, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
});
