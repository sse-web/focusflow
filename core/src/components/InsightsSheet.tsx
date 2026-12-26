import AppIcon from './AppIcon';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FocusGuard } from '../../modules/focus-guard';
import { usePlugins } from '../plugins/bridge';
import { useT } from '../i18n';
import { hourLabel, summarize, type BlockEvent } from '../insights';
import { SHORT_PLATFORMS, useShield } from '../shield';
import { R, useTheme } from '../theme';
import FullSheet from './FullSheet';
import Tile from './Tile';

/** Which apps tempted the user, and when, over the last 7 days. */
export default function InsightsSheet({ events, onClose }: { events: BlockEvent[]; onClose: () => void }) {
  const hasReels = usePlugins().reels?.installed ?? false;
  const t = useTheme();
  const sum = useMemo(() => summarize(events), [events]);
  const unlocks = useShield((s) => s.unlocks);
  const weekUnlocks = unlocks.filter((u) => u.t >= Date.now() - 7 * 86400000).length;
  const maxApp = Math.max(1, ...sum.apps.map((a) => a.count));
  const maxHour = Math.max(1, ...sum.byHour);
  const maxDay = Math.max(1, ...sum.byDay.map((d) => d.count));
  const card = { backgroundColor: t.card, borderColor: t.border };
  const tr = useT();
  const [live, setLive] = useState(() => ({ scroll: FocusGuard.getScrollStats(), timers: FocusGuard.getAppTimerStates(), now: Date.now() }));
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => {
    FocusGuard.listApps().then((a) => setNames(Object.fromEntries(a.map((x) => [x.packageName, x.label])))).catch(() => {});
    const id = setInterval(() => setLive({ scroll: FocusGuard.getScrollStats(), timers: FocusGuard.getAppTimerStates(), now: Date.now() }), 1000);
    return () => clearInterval(id);
  }, []);
  const cooling = live.timers.filter((s) => s.cooldownUntil > live.now);
  const perApp = SHORT_PLATFORMS.map(([name, pkgs]) => ({ name, count: pkgs.reduce((n, p) => n + (live.scroll.byPkg[p] ?? 0), 0) })).filter((x) => x.count > 0);
  const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
  const Label = ({ text }: { text: string }) => <Text style={[styles.label, { color: t.muted }]}>{text.toUpperCase()}</Text>;

  return (
    <FullSheet title={tr('shield.insights')} onClose={onClose}>
      {hasReels ? (
        <>
          <Text style={[styles.label, { color: t.muted, marginTop: 0 }]}>{tr('ins.shorts')}</Text>
          <View style={[styles.group, card, { marginBottom: 16 }]}>
            <Text style={{ color: t.text, fontWeight: '700', fontSize: 18 }}>{tr('scroll.today').replace('{n}', String(live.scroll.total)).replace('{limit}', String(live.scroll.limit))}</Text>
            {perApp.map((a) => (
              <View key={a.name} style={[styles.between, { marginTop: 8, marginBottom: 0 }]}><Text style={{ color: t.text }}>{a.name}</Text><Text style={{ color: t.muted }}>{a.count}</Text></View>
            ))}
          </View>
        </>
      ) : null}
      {cooling.length > 0 ? (
        <>
          <Text style={[styles.label, { color: t.muted, marginTop: 0 }]}>{tr('ins.cooldowns')}</Text>
          <View style={[styles.group, card, { marginBottom: 16 }]}>
            {cooling.map((s) => (
              <View key={s.pkg} style={styles.between}>
                <View style={{ marginRight: 10 }}><AppIcon pkg={s.pkg} size={28} /></View>
                <Text style={{ color: t.text, fontWeight: '600', flex: 1 }}>{names[s.pkg] ?? s.pkg}</Text>
                <Text style={{ color: t.muted }}>{tr('timer.cooling').replace('{n}', String(s.strikeCount)).replace('{t}', clock(s.cooldownUntil - live.now))}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
      {sum.total === 0 ? (
        <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22 }}>
          Nothing yet. When Shield blocks an app, it is counted here, so you can see which apps and times tempt you most. Only the last 7 days are shown, and everything stays on your phone.
        </Text>
      ) : (
        <>
          <View style={styles.row}>
            <Tile value={String(sum.total)} label="Blocked this week" />
            <Tile value={sum.apps[0]?.label ?? '-'} label="Most tried" />
          </View>
          <View style={[styles.row, { marginTop: 10 }]}>
            <Tile value={sum.peakHour === null ? '-' : hourLabel(sum.peakHour)} label="Busiest hour" />
            <Tile value={String(weekUnlocks)} label="Unlocked" />
          </View>

          <Label text="Apps you tried to open" />
          <View style={[styles.group, card]}>
            {sum.apps.slice(0, 6).map((a) => (
              <View key={a.pkg} style={{ marginBottom: 12 }}>
                <View style={styles.between}><View style={{ marginRight: 10 }}><AppIcon pkg={a.pkg} size={28} /></View><Text style={{ color: t.text, fontWeight: '600', flex: 1 }}>{a.label}</Text><Text style={{ color: t.muted }}>{a.count}</Text></View>
                <View style={[styles.track, { backgroundColor: t.primarySoft }]}><View style={{ width: `${(a.count / maxApp) * 100}%`, height: '100%', backgroundColor: t.primary, borderRadius: 4 }} /></View>
              </View>
            ))}
          </View>

          <Label text="By day" />
          <View style={[styles.group, card, styles.chart]}>
            {sum.byDay.map((d, i) => (
              <View key={i} style={styles.col}>
                <View style={[styles.barBox]}><View style={{ height: `${(d.count / maxDay) * 100}%`, minHeight: d.count ? 4 : 0, backgroundColor: t.primary, borderRadius: 4 }} /></View>
                <Text style={styles.tick}>{d.label.slice(0, 2)}</Text>
              </View>
            ))}
          </View>

          <Label text="By hour of day" />
          <View style={[styles.group, card, styles.chart]}>
            {sum.byHour.map((c, h) => (
              <View key={h} style={styles.col}>
                <View style={styles.barBox}><View style={{ height: `${(c / maxHour) * 100}%`, minHeight: c ? 3 : 0, backgroundColor: t.primary, borderRadius: 2 }} /></View>
                {h % 6 === 0 ? <Text style={[styles.tick, { color: t.muted }]}>{h}</Text> : <Text style={styles.tick}> </Text>}
              </View>
            ))}
          </View>
        </>
      )}
    </FullSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  label: { fontSize: 12, fontWeight: '600', letterSpacing: 1, marginTop: 24, marginBottom: 10 },
  group: { borderWidth: 1, borderRadius: R.card, padding: 16 },
  between: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 130, paddingBottom: 8 },
  col: { flex: 1, alignItems: 'center', height: '100%' },
  barBox: { flex: 1, width: '100%', justifyContent: 'flex-end' },
  tick: { fontSize: 10, marginTop: 4, color: '#8A90A0' },
});
