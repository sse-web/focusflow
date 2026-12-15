import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../auth';
import AccountSheet from '../components/AccountSheet';
import { useNavigation } from '@react-navigation/native';
import { useStore } from '../store';
import { useTimer } from '../timer';
import { useSettings } from '../settings';
import { useTheme } from '../theme';
import { useToday } from '../util/date';
import { doneOn, minutesOn, sessionDay, streakDays } from '../stats';
import { useBlockCounts } from '../useBlockCounts';
import Chip from '../components/Chip';
import Tile from '../components/Tile';
import TaskCard from '../components/TaskCard';

const RANK = { high: 0, medium: 1, low: 2 } as const;

export default function HomeScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const nav = useNavigation<any>();
  const today = useToday();
  const tasks = useStore((s) => s.tasks);
  const sessions = useStore((s) => s.sessions);
  const setActive = useStore((s) => s.setActive);
  const goal = useSettings((s) => s.goalMinutes);
  const setGoal = useSettings((s) => s.setGoal);
  const blocks = useBlockCounts();
  const [account, setAccount] = useState(false);
  const profile = useAuth((s) => s.profile);

  const minutes = useMemo(() => minutesOn(sessions, today), [sessions, today]);
  const done = doneOn(tasks, today);
  const blocked = blocks[today] ?? 0;
  const top = useMemo(
    () => tasks.filter((x) => !x.isCompleted && !!x.dueDate && x.dueDate <= today)
      .sort((a, b) => RANK[a.priority] - RANK[b.priority] || a.order - b.order).slice(0, 4),
    [tasks, today]
  );
  const h = new Date().getHours();
  const greeting = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const focus = (id: string) => { setActive(id); void useTimer.getState().quickStart(); nav.navigate('Focus'); };

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 8, paddingBottom: 40 }}>
      <View style={styles.top}>
        <Text style={[styles.h, { color: t.text, flex: 1, marginBottom: 0 }]}>{greeting}{profile ? `, ${profile.name.split(' ')[0]}` : ''} 👋</Text>
        <Pressable onPress={() => setAccount(true)} hitSlop={10} accessibilityLabel="Account"><Ionicons name={profile ? 'person-circle' : 'person-circle-outline'} size={32} color={t.primary} /></Pressable>
      </View>

      <View style={styles.row}>
        <Tile value={`${minutes}m`} label="Focused today" />
        <Tile value={`🔥 ${streakDays(sessions, today)}`} label="Day streak" />
        <Tile value={String(done)} label="Tasks done" />
      </View>

      <View style={[styles.card, { backgroundColor: t.card, borderColor: t.border }]}>
        <Text style={{ color: t.text, fontWeight: '700' }}>Daily goal · {minutes} / {goal} min</Text>
        <View style={[styles.bar, { backgroundColor: t.border }]}>
          <View style={{ width: `${Math.min(100, (minutes / goal) * 100)}%`, height: '100%', backgroundColor: minutes >= goal ? t.ok : t.primary, borderRadius: 4 }} />
        </View>
        {minutes >= goal ? <Text style={{ color: t.ok, marginBottom: 6 }}>Goal reached 🎉</Text> : null}
        <View style={styles.wrap}>
          {[60, 120, 180, 240].map((g) => <Chip key={g} label={`${g / 60}h`} selected={goal === g} onPress={() => setGoal(g)} />)}
        </View>
        {blocked > 0 ? <Text style={{ color: t.muted, fontSize: 13 }}>🛡 Distractions blocked today: {blocked}</Text> : null}
      </View>

      <Text style={[styles.sec, { color: t.text }]}>Top tasks for today</Text>
      {top.length === 0 ? (
        <View style={styles.empty}>
          <Text style={{ fontSize: 36 }}>{done ? '🎉' : '🌤'}</Text>
          <Text style={{ color: t.muted, marginTop: 4, textAlign: 'center' }}>{done ? 'Today is done. Great work.' : 'Nothing due today. Add a task in the Tasks tab.'}</Text>
        </View>
      ) : top.map((x) => <TaskCard key={x.id} task={x} today={today} expanded={false} mini onFocus={() => focus(x.id)} />)}

      <Pressable onPress={() => nav.navigate('Focus')} style={[styles.cta, { backgroundColor: t.primary }]}>
        <Text style={{ color: t.onPrimary, fontWeight: '800', fontSize: 16 }}>Start focusing</Text>
      </Pressable>
      {sessions.some((s) => sessionDay(s) === today) ? null : <Text style={{ color: t.muted, textAlign: 'center', marginTop: 10, fontSize: 12.5 }}>Finish one session today to keep your streak going.</Text>}
      {account ? <AccountSheet onClose={() => setAccount(false)} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  h: { fontSize: 28, fontWeight: '800', marginBottom: 12 },
  row: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  card: { borderWidth: 1, borderRadius: 14, padding: 14 },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden', marginVertical: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 },
  sec: { fontSize: 17, fontWeight: '700', marginTop: 20, marginBottom: 10 },
  empty: { alignItems: 'center', paddingVertical: 24 },
  cta: { borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 8 },
});
