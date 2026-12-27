import PluginSlot from '../components/PluginSlot';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { useToday } from '../util/date';
import { bySubject, doneSince, fmtDuration, lastDays, streakDays } from '../stats';
import { useBlockCounts } from '../useBlockCounts';
import Tile from '../components/Tile';
import Heatmap from '../components/Heatmap';
import GoalsSheet from '../components/GoalsSheet';
import { weekMinutesBySubject } from '../plan';
import { fmtMin } from '../report';
import { useStudy } from '../study';
import { useUi } from '../ui';

export default function AnalyticsScreen({ onBack }: { onBack?: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const today = useToday();
  const tasks = useStore((s) => s.tasks);
  const sessions = useStore((s) => s.sessions);
  const tags = useStore((s) => s.tags);
  const blocks = useBlockCounts();
  const goals = useStudy((s) => s.goals);
  const showReport = useUi((s) => s.showReport);
  const [editGoals, setEditGoals] = useState(false);
  const weekBy = useMemo(() => weekMinutesBySubject(sessions, today), [sessions, today]);
  const goalList = Object.entries(goals);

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
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {onBack ? <Pressable onPress={onBack} hitSlop={12} accessibilityLabel="Back" style={{ marginBottom: 12 }}><Ionicons name="chevron-back" size={24} color={t.text} /></Pressable> : null}
        <Text style={[styles.h, { color: t.text }]}>Analytics</Text>
      </View>
      <PluginSlot name="analytics.header" />
      <View style={styles.row}><Tile value={String(completed)} label="Tasks completed" /><Tile value={String(doneSince(tasks, Date.now() - 7 * 864e5))} label="This week" /></View>
      <View style={styles.row}><Tile value={fmtDuration(total)} label="Total focus" /><Tile value={String(sessions.length)} label="Sessions" /></View>
      <View style={styles.row}><Tile value={`🔥 ${streakDays(sessions, today)}`} label="Day streak" /><Tile value={`🛡 ${weekBlocks}`} label="Blocked this week" /></View>

      <Pressable onPress={showReport} accessibilityRole="button" style={[styles.link, { backgroundColor: t.card, borderColor: t.border }]}>
        <Ionicons name="stats-chart-outline" size={20} color={t.primary} />
        <View style={{ flex: 1 }}><Text style={{ color: t.text, fontWeight: '700' }}>Weekly report</Text><Text style={{ color: t.muted, fontSize: 12.5 }}>How this week compares with last week</Text></View>
        <Ionicons name="chevron-forward" size={18} color={t.muted} />
      </Pressable>

      <View style={styles.secRow}>
        <Text style={[styles.sec, { color: t.text, marginTop: 0, marginBottom: 0 }]}>Weekly goals</Text>
        <Pressable onPress={() => setEditGoals(true)} hitSlop={8}><Text style={{ color: t.primary, fontWeight: '600' }}>{goalList.length ? 'Edit' : 'Set goals'}</Text></Pressable>
      </View>
      <View style={card}>
        {goalList.length === 0 ? <Text style={{ color: t.muted }}>Set a weekly focus goal for each subject to see your progress here.</Text> : goalList.map(([name, goal]) => {
          const done = weekBy[name] ?? 0;
          const met = done >= goal;
          return (
            <View key={name} style={{ marginVertical: 6 }}>
              <View style={styles.between}><Text style={{ color: t.text, fontWeight: '600' }}>{name}</Text><Text style={{ color: met ? t.ok : t.muted, fontSize: 13 }}>{met ? 'Goal met  ' : ''}{fmtMin(done)} / {fmtMin(goal)}</Text></View>
              <View style={[styles.track, { backgroundColor: t.border, marginTop: 6 }]}><View style={{ width: `${Math.min(100, (done / goal) * 100)}%`, height: '100%', backgroundColor: met ? t.ok : colorOf(name), borderRadius: 5 }} /></View>
            </View>
          );
        })}
      </View>

      <Text style={[styles.sec, { color: t.text }]}>Focus calendar</Text>
      <Heatmap sessions={sessions} today={today} />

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
      {editGoals ? <GoalsSheet onClose={() => setEditGoals(false)} /> : null}
      <PluginSlot name="analytics.cards" />
      <PluginSlot name="analytics.footer" />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  h: { fontSize: 28, fontWeight: '800', marginBottom: 12 },
  row: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  sec: { fontSize: 17, fontWeight: '700', marginTop: 14, marginBottom: 10 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 20, padding: 14, marginTop: 4 },
  secRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 18, marginBottom: 10 },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  card: { borderWidth: 1, borderRadius: 20, padding: 14 },
  subject: { flexDirection: 'row', alignItems: 'center', marginVertical: 6 },
  track: { flex: 1, height: 10, borderRadius: 5, overflow: 'hidden' },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 160 },
  col: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
});
