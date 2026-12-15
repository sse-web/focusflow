import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { useToday } from '../util/date';
import { bySubject, doneSince, fmtDuration, lastDays, streakDays } from '../stats';
import { useBlockCounts } from '../useBlockCounts';
import Tile from '../components/Tile';

export default function AnalyticsScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const today = useToday();
  const tasks = useStore((s) => s.tasks);
  const sessions = useStore((s) => s.sessions);
  const tags = useStore((s) => s.tags);
  const blocks = useBlockCounts();

  const total = useMemo(() => sessions.reduce((a, s) => a + s.minutes, 0), [sessions]);
  const subjects = useMemo(() => bySubject(sessions, tasks), [sessions, tasks]);
  const week = useMemo(() => lastDays(sessions, today), [sessions, today]);
  const maxSubject = Math.max(1, ...subjects.map((x) => x.minutes));
  const maxDay = Math.max(1, ...week.map((d) => d.minutes));
  const weekBlocks = week.reduce((a, d) => a + (blocks[d.day] ?? 0), 0);
  const colorOf = (name: string) => tags.find((x) => x.name === name)?.color ?? '#8A8F98';
  const completed = tasks.filter((x) => x.isCompleted).length;

  const card = [styles.card, { backgroundColor: t.card, borderColor: t.border }];

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 8, paddingBottom: 40 }}>
      <Text style={[styles.h, { color: t.text }]}>Analytics</Text>
      <View style={styles.row}><Tile value={String(completed)} label="Tasks completed" /><Tile value={String(doneSince(tasks, Date.now() - 7 * 864e5))} label="This week" /></View>
      <View style={styles.row}><Tile value={fmtDuration(total)} label="Total focus" /><Tile value={String(sessions.length)} label="Sessions" /></View>
      <View style={styles.row}><Tile value={`🔥 ${streakDays(sessions, today)}`} label="Day streak" /><Tile value={`🛡 ${weekBlocks}`} label="Blocked this week" /></View>

      <Text style={[styles.sec, { color: t.text }]}>Time by subject</Text>
      <View style={card}>
        {subjects.length === 0 ? <Text style={{ color: t.muted }}>Finish a focus session to see time per subject.</Text> : subjects.map((x) => (
          <View key={x.name} style={styles.subject}>
            <Text style={{ color: t.text, width: 84 }} numberOfLines={1}>{x.name}</Text>
            <View style={[styles.track, { backgroundColor: t.border }]}>
              <View style={{ width: `${(x.minutes / maxSubject) * 100}%`, height: '100%', backgroundColor: colorOf(x.name), borderRadius: 5 }} />
            </View>
            <Text style={{ color: t.muted, fontSize: 12, marginLeft: 8 }}>{x.minutes}m · {x.done} done</Text>
          </View>
        ))}
      </View>

      <Text style={[styles.sec, { color: t.text }]}>Last 7 days (minutes)</Text>
      <View style={[card, styles.chart]}>
        {week.map((d) => (
          <View key={d.day} style={styles.col}>
            {d.minutes ? <Text style={{ color: t.muted, fontSize: 11 }}>{d.minutes}</Text> : null}
            <View style={{ width: '100%', height: Math.max(3, (d.minutes / maxDay) * 90), backgroundColor: t.primary, borderTopLeftRadius: 6, borderTopRightRadius: 6, marginBottom: 4 }} />
            <Text style={{ color: t.muted, fontSize: 11 }}>{d.label}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  h: { fontSize: 28, fontWeight: '800', marginBottom: 12 },
  row: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  sec: { fontSize: 17, fontWeight: '700', marginTop: 14, marginBottom: 10 },
  card: { borderWidth: 1, borderRadius: 14, padding: 14 },
  subject: { flexDirection: 'row', alignItems: 'center', marginVertical: 6 },
  track: { flex: 1, height: 10, borderRadius: 5, overflow: 'hidden' },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 160 },
  col: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
});
