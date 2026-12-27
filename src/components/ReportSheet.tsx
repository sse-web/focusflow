import PluginSlot from './PluginSlot';
import React, { useMemo } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FocusGuard } from '../../modules/focus-guard';
import { useBlockEvents } from '../insights';
import { cardData } from '../reportCard';
import { buildReport, fmtMin } from '../report';
import { useStore } from '../store';
import { useStudy } from '../study';
import { R, useTheme } from '../theme';
import { fmtDate, useToday } from '../util/date';
import FullSheet from './FullSheet';
import Tile from './Tile';

/** The week from Monday to Sunday: focus time against last week, best day, subjects and goals. */
export default function ReportSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const today = useToday();
  const sessions = useStore((s) => s.sessions);
  const tasks = useStore((s) => s.tasks);
  const tags = useStore((s) => s.tags);
  const goals = useStudy((s) => s.goals);
  const events = useBlockEvents();
  const r = useMemo(() => buildReport(sessions, tasks, goals, events, today), [sessions, tasks, goals, events, today]);
  const maxDay = Math.max(1, ...r.days.map((d) => d.minutes));
  const maxSub = Math.max(1, ...r.subjects.map((s) => s.minutes));
  const colorOf = (n: string) => tags.find((x) => x.name === n)?.color ?? t.primary;
  const delta = r.prevMinutes > 0 ? Math.round(((r.minutes - r.prevMinutes) / r.prevMinutes) * 100) : null;
  const card = { backgroundColor: t.card, borderColor: t.border };
  const Label = ({ text }: { text: string }) => <Text style={[styles.label, { color: t.muted }]}>{text.toUpperCase()}</Text>;

  const share = async () => {
    const data = cardData(
      { ...r, range: `${fmtDate(r.from)} – ${fmtDate(r.to)}`, subjects: r.subjects.map((x) => ({ ...x, color: colorOf(x.name) })) },
      { title: 'My focus week', totalLabel: 'FOCUS TIME', vs: 'vs last week', subjects: 'TOP SUBJECTS', sessions: 'Sessions', tasks: 'Tasks done', streak: 'Day streak', blocked: 'Blocked tries' },
      { bg: t.bg, card: t.card, text: t.text, muted: t.muted, primary: t.primary }, fmtMin,
    );
    try { if (!(await FocusGuard.shareReport(data))) Alert.alert('Weekly report', 'Sharing needs the installed app.'); }
    catch (e) { Alert.alert('Could not share', (e as Error).message); }
  };

  return (
    <FullSheet title="Weekly report" onClose={onClose}>
      <Text style={{ color: t.muted }}>{fmtDate(r.from)} to {fmtDate(r.to)}</Text>
      <View style={[styles.hero, card]}>
        <Text style={{ color: t.muted, fontSize: 12, letterSpacing: 1, fontWeight: '600' }}>FOCUS TIME</Text>
        <Text style={{ color: t.primary, fontSize: 46, fontWeight: '700', letterSpacing: -1.5, marginTop: 4 }}>{fmtMin(r.minutes)}</Text>
        <Text style={{ color: delta === null ? t.muted : delta >= 0 ? t.ok : t.warn, fontWeight: '600' }}>
          {delta === null ? (r.prevMinutes === 0 && r.minutes > 0 ? 'Your first tracked week' : 'No focus time yet') : `${delta >= 0 ? 'Up' : 'Down'} ${Math.abs(delta)}% from last week (${fmtMin(r.prevMinutes)})`}
        </Text>
      </View>

      <View style={styles.row}><Tile value={String(r.sessions)} label="Sessions" /><Tile value={String(r.tasksDone)} label="Tasks done" /></View>
      <View style={[styles.row, { marginTop: 10 }]}><Tile value={`${r.streak}`} label="Day streak" /><Tile value={String(r.blocked)} label="Blocked tries" /></View>
      {r.avgRating !== null || r.bestDay ? (
        <View style={[styles.row, { marginTop: 10 }]}>
          {r.bestDay ? <Tile value={new Date(r.bestDay.day + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long' })} label={`Best day (${fmtMin(r.bestDay.minutes)})`} /> : null}
          {r.avgRating !== null ? <Tile value={`${r.avgRating.toFixed(1)} / 5`} label="Average focus rating" /> : null}
        </View>
      ) : null}

      <Label text="Each day" />
      <View style={[styles.chart, card]}>
        {r.days.map((d) => (
          <View key={d.day} style={styles.col}>
            <View style={styles.barBox}><View style={{ height: `${(d.minutes / maxDay) * 100}%`, minHeight: d.minutes ? 4 : 0, backgroundColor: t.primary, borderRadius: 5 }} /></View>
            <Text style={{ color: t.muted, fontSize: 11, marginTop: 6 }}>{d.label.slice(0, 2)}</Text>
          </View>
        ))}
      </View>

      {r.subjects.length ? (
        <>
          <Label text="By subject" />
          <View style={[styles.box, card]}>
            {r.subjects.slice(0, 6).map((s) => (
              <View key={s.name} style={{ marginBottom: 12 }}>
                <View style={styles.between}><Text style={{ color: t.text, fontWeight: '600' }}>{s.name}</Text><Text style={{ color: t.muted }}>{fmtMin(s.minutes)}</Text></View>
                <View style={[styles.track, { backgroundColor: t.border }]}><View style={{ width: `${(s.minutes / maxSub) * 100}%`, height: '100%', backgroundColor: colorOf(s.name), borderRadius: 4 }} /></View>
              </View>
            ))}
          </View>
        </>
      ) : null}

      {r.goals.length ? (
        <>
          <Label text="Weekly goals" />
          <View style={[styles.box, card]}>
            {r.goals.map((g) => {
              const met = g.done >= g.goal;
              return (
                <View key={g.subject} style={{ marginBottom: 12 }}>
                  <View style={styles.between}>
                    <Text style={{ color: t.text, fontWeight: '600' }}>{g.subject}</Text>
                    <Text style={{ color: met ? t.ok : t.muted, fontWeight: '600' }}>{met ? 'Goal met  ' : ''}{fmtMin(g.done)} / {fmtMin(g.goal)}</Text>
                  </View>
                  <View style={[styles.track, { backgroundColor: t.border }]}><View style={{ width: `${Math.min(100, (g.done / g.goal) * 100)}%`, height: '100%', backgroundColor: met ? t.ok : colorOf(g.subject), borderRadius: 4 }} /></View>
                </View>
              );
            })}
          </View>
        </>
      ) : null}

      <Pressable onPress={share} accessibilityRole="button" style={[styles.cta, { backgroundColor: t.primarySoft }]}>
        <Ionicons name="share-outline" size={20} color={t.primary} /><Text style={{ color: t.primary, fontWeight: '700', fontSize: 16 }}>Share my week</Text>
      </Pressable>
      <PluginSlot name="report.sections" />
    </FullSheet>
  );
}

const styles = StyleSheet.create({
  hero: { borderWidth: 1, borderRadius: R.hero, padding: 20, marginTop: 12, marginBottom: 12 },
  row: { flexDirection: 'row', gap: 10 },
  label: { fontSize: 12, fontWeight: '600', letterSpacing: 1, marginTop: 24, marginBottom: 10 },
  chart: { borderWidth: 1, borderRadius: R.card, padding: 14, flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 150 },
  col: { flex: 1, alignItems: 'center', height: '100%' },
  barBox: { flex: 1, width: '100%', justifyContent: 'flex-end' },
  box: { borderWidth: 1, borderRadius: R.card, padding: 16 },
  between: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  cta: { height: 52, borderRadius: R.button - 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 24 },
});
