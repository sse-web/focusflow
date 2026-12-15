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
import { R, useTheme } from '../theme';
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
  const activeId = useStore((s) => s.activeTaskId);
  const setActive = useStore((s) => s.setActive);
  const focusMin = useTimer((s) => s.focusMin);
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
  const active = tasks.find((x) => x.id === activeId) ?? null;
  const h = new Date().getHours();
  const greeting = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const focus = (id: string) => { setActive(id); void useTimer.getState().quickStart(); nav.navigate('Focus'); };
  const card = { backgroundColor: t.card, borderColor: t.border };

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, paddingBottom: 40 }}>
      <View style={styles.top}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.muted, fontSize: 14 }}>{greeting}{profile ? `, ${profile.name.split(' ')[0]}` : ''}</Text>
          <Text style={[styles.h, { color: t.text }]}>Ready to focus?</Text>
        </View>
        <Pressable onPress={() => setAccount(true)} hitSlop={10} accessibilityLabel="Account"
          style={[styles.avatar, { backgroundColor: t.primarySoft }]}>
          {profile
            ? <Text style={{ color: t.primary, fontWeight: '700', fontSize: 16 }}>{(profile.name || 'S').trim().charAt(0).toUpperCase()}</Text>
            : <Ionicons name="person-outline" size={20} color={t.primary} />}
        </Pressable>
      </View>

      <View style={[styles.hero, card]}>
        <View style={styles.heroRow}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={[styles.eyebrow, { color: t.muted }]}>NEXT SESSION</Text>
            <Text style={{ color: t.text, fontSize: 17, fontWeight: '600', marginTop: 4 }} numberOfLines={1}>{active ? active.title : 'Free focus'}</Text>
          </View>
          <Text style={{ color: t.primary, fontSize: 44, fontWeight: '700', letterSpacing: -1, fontVariant: ['tabular-nums'] }}>{String(focusMin).padStart(2, '0')}:00</Text>
        </View>
        <Pressable onPress={() => nav.navigate('Focus')} accessibilityRole="button" style={[styles.cta, { backgroundColor: t.primary }]}>
          <Ionicons name="play" size={18} color={t.onPrimary} />
          <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>Start focus</Text>
        </Pressable>
      </View>

      <View style={styles.row}>
        <Tile value={minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`} label="Focused today" />
        <Tile value={String(streakDays(sessions, today))} label="Day streak" />
        <Tile value={String(done)} label="Tasks done" />
      </View>

      <View style={[styles.goal, card]}>
        <View style={styles.heroRow}>
          <Text style={{ color: t.text, fontWeight: '700', fontSize: 15 }}>Daily goal</Text>
          <Text style={{ color: t.muted, fontSize: 13 }}>{minutes} / {goal} min</Text>
        </View>
        <View style={[styles.bar, { backgroundColor: t.primarySoft }]}>
          <View style={{ width: `${Math.min(100, (minutes / goal) * 100)}%`, height: '100%', backgroundColor: minutes >= goal ? t.ok : t.primary, borderRadius: 5 }} />
        </View>
        {minutes >= goal ? <Text style={{ color: t.ok, marginBottom: 8, fontWeight: '600' }}>Goal reached. Great work.</Text> : null}
        <View style={styles.wrap}>
          {[60, 120, 180, 240].map((g) => <Chip key={g} label={`${g / 60}h`} selected={goal === g} onPress={() => setGoal(g)} />)}
        </View>
        {blocked > 0 ? (
          <View style={styles.shieldRow}>
            <Ionicons name="shield-checkmark-outline" size={16} color={t.muted} />
            <Text style={{ color: t.muted, fontSize: 13 }}>Distractions blocked today: {blocked}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.secRow}>
        <Text style={{ color: t.text, fontSize: 17, fontWeight: '700' }}>Up next</Text>
        <Pressable onPress={() => nav.navigate('Tasks')} hitSlop={8}><Text style={{ color: t.primary, fontWeight: '600', fontSize: 13.5 }}>See all</Text></Pressable>
      </View>
      {top.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name={done ? 'checkmark-done-circle-outline' : 'sunny-outline'} size={44} color={t.muted} />
          <Text style={{ color: t.muted, marginTop: 8, textAlign: 'center' }}>{done ? 'Today is done. Great work.' : 'Nothing due today. Add a task in the Tasks tab.'}</Text>
        </View>
      ) : top.map((x) => <TaskCard key={x.id} task={x} today={today} expanded={false} mini onFocus={() => focus(x.id)} />)}

      {sessions.some((s) => sessionDay(s) === today) ? null : <Text style={{ color: t.muted, textAlign: 'center', marginTop: 14, fontSize: 12.5 }}>Finish one session today to keep your streak going.</Text>}
      {account ? <AccountSheet onClose={() => setAccount(false)} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  h: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5, marginTop: 2 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  hero: { borderWidth: 1, borderRadius: R.hero, padding: 20 },
  heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrow: { fontSize: 12, fontWeight: '600', letterSpacing: 1 },
  cta: { marginTop: 18, height: 54, borderRadius: R.button - 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  row: { flexDirection: 'row', gap: 10, marginTop: 12, marginBottom: 12 },
  goal: { borderWidth: 1, borderRadius: R.card, padding: 16 },
  bar: { height: 10, borderRadius: 5, overflow: 'hidden', marginVertical: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 2 },
  shieldRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  secRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 24, marginBottom: 12 },
  empty: { alignItems: 'center', paddingVertical: 24 },
});
