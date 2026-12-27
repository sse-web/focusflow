import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../auth';
import AccountSheet from '../components/AccountSheet';
import SettingsSheet from '../components/SettingsSheet';
import ExamsSheet from '../components/ExamsSheet';
import UpdateSheet, { UpdateBanner } from '../components/UpdateSheet';
import HomeTimer from '../components/HomeTimer';
import ProgressSheet from '../components/ProgressSheet';
import SocialSheet from '../components/SocialSheet';
import { useProgressInfo } from '../progressStore';
import { addDaysTo, mondayOf } from '../plan';
import { examPlan } from '../plan';
import { fmtMin } from '../report';
import { useStudy } from '../study';
import { useT } from '../i18n';
import { useNavigation } from '@react-navigation/native';
import { useStore } from '../store';
import { useTimer } from '../timer';
import { useSettings } from '../settings';
import { R, useTheme } from '../theme';
import { useToday } from '../util/date';
import { avgRating, doneOn, minutesOn, sessionDay, streakDays } from '../stats';
import { useBlockCounts } from '../useBlockCounts';
import Chip from '../components/Chip';
import Tile from '../components/Tile';
import TaskCard from '../components/TaskCard';

const RANK = { high: 0, medium: 1, low: 2 } as const;

export default function HomeScreen() {
  const t = useTheme();
  const tr = useT();
  const [settings, setSettings] = useState(false);
  const [exams, setExams] = useState(false);
  const modules = useSettings((x) => x.modules);
  const [updates, setUpdates] = useState(false);
  const [progress, setProgress] = useState(false);
  const [friends, setFriends] = useState(false);
  const { info: lvl } = useProgressInfo();
  const examList = useStudy((s) => s.exams);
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
  const nextExam = useMemo(() => {
    const up = examList.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
    return up ? { exam: up, plan: examPlan(up, sessions, today) } : null;
  }, [examList, sessions, today]);
  const treesWeek = useMemo(() => {
    const from = mondayOf(today), to = addDaysTo(from, 6);
    return sessions.filter((s) => { const d = sessionDay(s); return d >= from && d <= to; }).length;
  }, [sessions, today]);
  const rating = useMemo(() => avgRating(sessions), [sessions]);
  const blocked = blocks[today] ?? 0;
  const top = useMemo(
    () => tasks.filter((x) => !x.isCompleted && !!x.dueDate && x.dueDate <= today)
      .sort((a, b) => RANK[a.priority] - RANK[b.priority] || a.order - b.order).slice(0, 4),
    [tasks, today]
  );
  const active = tasks.find((x) => x.id === activeId) ?? null;
  const h = new Date().getHours();
  const greeting = h < 12 ? tr('home.morning') : h < 18 ? tr('home.afternoon') : tr('home.evening');
  const focus = (id: string) => { setActive(id); void useTimer.getState().quickStart(); nav.navigate('Focus'); };
  const card = { backgroundColor: t.card, borderColor: t.border };

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, paddingBottom: 40 }}>
      <View style={styles.top}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.muted, fontSize: 14 }}>{greeting}{profile ? `, ${profile.name.split(' ')[0]}` : ''}</Text>
          <Text style={[styles.h, { color: t.text }]}>{tr('home.ready')}</Text>
        </View>
        <Pressable onPress={() => setSettings(true)} hitSlop={10} accessibilityLabel="Settings"
          style={[styles.avatar, { backgroundColor: t.card, borderWidth: 1, borderColor: t.border, marginRight: 10 }]}>
          <Ionicons name="settings-outline" size={20} color={t.text} />
        </Pressable>
        <Pressable onPress={() => setAccount(true)} hitSlop={10} accessibilityLabel="Account"
          style={[styles.avatar, { backgroundColor: t.primarySoft }]}>
          {profile
            ? <Text style={{ color: t.primary, fontWeight: '700', fontSize: 16 }}>{(profile.name || 'S').trim().charAt(0).toUpperCase()}</Text>
            : <Ionicons name="person-outline" size={20} color={t.primary} />}
        </Pressable>
      </View>

      <UpdateBanner onPress={() => setUpdates(true)} />

      <HomeTimer>
        <View style={[styles.hero, card]}>
          <View style={styles.heroRow}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.eyebrow, { color: t.muted }]}>{tr('home.next')}</Text>
              <Text style={{ color: t.text, fontSize: 17, fontWeight: '600', marginTop: 4 }} numberOfLines={1}>{active ? active.title : tr('home.free')}</Text>
            </View>
            <Text style={{ color: t.primary, fontSize: 44, fontWeight: '700', letterSpacing: -1, fontVariant: ['tabular-nums'] }}>{String(focusMin).padStart(2, '0')}:00</Text>
          </View>
          <Pressable onPress={() => nav.navigate('Focus')} accessibilityRole="button" style={[styles.cta, { backgroundColor: t.primary }]}>
            <Ionicons name="play" size={18} color={t.onPrimary} />
            <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>{tr('home.start')}</Text>
          </Pressable>
        </View>
      </HomeTimer>

      <View style={styles.row}>
        <Tile value={minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`} label={tr('home.today')} />
        <Tile value={String(streakDays(sessions, today))} label={tr('home.streak')} />
        <Tile value={String(done)} label={tr('home.done')} />
      </View>

      <View style={[styles.goal, card]}>
        <View style={styles.heroRow}>
          <Text style={{ color: t.text, fontWeight: '700', fontSize: 15 }}>{tr('home.goal')}</Text>
          <Text style={{ color: t.muted, fontSize: 13 }}>{minutes} / {goal} min</Text>
        </View>
        <View style={[styles.bar, { backgroundColor: t.primarySoft }]}>
          <View style={{ width: `${Math.min(100, (minutes / goal) * 100)}%`, height: '100%', backgroundColor: minutes >= goal ? t.ok : t.primary, borderRadius: 5 }} />
        </View>
        {minutes >= goal ? <Text style={{ color: t.ok, marginBottom: 8, fontWeight: '600' }}>Goal reached. Great work.</Text> : null}
        <View style={styles.wrap}>
          {[60, 120, 180, 240].map((g) => <Chip key={g} label={`${g / 60}h`} selected={goal === g} onPress={() => setGoal(g)} />)}
        </View>
        {rating !== null ? (
          <View style={styles.shieldRow}>
            <Ionicons name="star-outline" size={16} color={t.muted} />
            <Text style={{ color: t.muted, fontSize: 13 }}>{tr('home.rating')}: {rating.toFixed(1)} / 5</Text>
          </View>
        ) : null}
        {blocked > 0 ? (
          <View style={styles.shieldRow}>
            <Ionicons name="shield-checkmark-outline" size={16} color={t.muted} />
            <Text style={{ color: t.muted, fontSize: 13 }}>Distractions blocked today: {blocked}</Text>
          </View>
        ) : null}
      </View>

      {modules.exams ? (
      <Pressable onPress={() => setExams(true)} accessibilityRole="button" style={[styles.exam, card]}>
        <View style={[styles.examIcon, { backgroundColor: t.primarySoft }]}><Ionicons name="school-outline" size={22} color={t.primary} /></View>
        {nextExam ? (
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.text, fontWeight: '700', fontSize: 15.5 }} numberOfLines={1}>{nextExam.exam.name}</Text>
            <Text style={{ color: t.muted, fontSize: 13, marginTop: 2 }}>
              {nextExam.plan.daysLeft === 0 ? 'Exam today' : `${nextExam.plan.daysLeft} day${nextExam.plan.daysLeft === 1 ? '' : 's'} left`}
              {nextExam.plan.status === 'done' ? ' · target reached' : ` · ${nextExam.plan.todayLeft > 0 ? `${fmtMin(nextExam.plan.todayLeft)} to study today` : 'today\'s target done'}`}
            </Text>
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.text, fontWeight: '700', fontSize: 15.5 }}>Exam planner</Text>
            <Text style={{ color: t.muted, fontSize: 13, marginTop: 2 }}>Plan your study time before an exam</Text>
          </View>
        )}
        <Ionicons name="chevron-forward" size={18} color={t.muted} />
      </Pressable>
      ) : null}

      <View style={styles.duo}>
        <Pressable onPress={() => setProgress(true)} accessibilityRole="button" style={[styles.mini, card]}>
          <View style={[styles.lvl, { backgroundColor: t.primarySoft }]}><Text style={{ color: t.primary, fontWeight: '700', fontSize: 18 }}>{lvl.level}</Text></View>
          <Text style={{ color: t.text, fontWeight: '700', marginTop: 10 }}>{lvl.title}</Text>
          <Text style={{ color: t.muted, fontSize: 12.5, marginTop: 2 }}>{treesWeek} tree{treesWeek === 1 ? '' : 's'} this week</Text>
        </Pressable>
        <Pressable onPress={() => setFriends(true)} accessibilityRole="button" style={[styles.mini, card]}>
          <View style={[styles.lvl, { backgroundColor: t.primarySoft }]}><Ionicons name="people-outline" size={20} color={t.primary} /></View>
          <Text style={{ color: t.text, fontWeight: '700', marginTop: 10 }}>Friends</Text>
          <Text style={{ color: t.muted, fontSize: 12.5, marginTop: 2 }}>Leaderboard and groups</Text>
        </Pressable>
      </View>

      <View style={styles.secRow}>
        <Text style={{ color: t.text, fontSize: 17, fontWeight: '700' }}>{tr('home.upnext')}</Text>
        <Pressable onPress={() => nav.navigate('Tasks')} hitSlop={8}><Text style={{ color: t.primary, fontWeight: '600', fontSize: 13.5 }}>{tr('home.seeall')}</Text></Pressable>
      </View>
      {top.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name={done ? 'checkmark-done-circle-outline' : 'sunny-outline'} size={44} color={t.muted} />
          <Text style={{ color: t.muted, marginTop: 8, textAlign: 'center' }}>{done ? 'Today is done. Great work.' : 'Nothing due today. Add a task in the Tasks tab.'}</Text>
        </View>
      ) : top.map((x) => <TaskCard key={x.id} task={x} today={today} expanded={false} mini onFocus={() => focus(x.id)} />)}

      {sessions.some((s) => sessionDay(s) === today) ? null : <Text style={{ color: t.muted, textAlign: 'center', marginTop: 14, fontSize: 12.5 }}>Finish one session today to keep your streak going.</Text>}
      {progress ? <ProgressSheet onClose={() => setProgress(false)} /> : null}
      {friends ? <SocialSheet onClose={() => setFriends(false)} /> : null}
      {updates ? <UpdateSheet onClose={() => setUpdates(false)} /> : null}
      {exams ? <ExamsSheet onClose={() => setExams(false)} /> : null}
      {settings ? <SettingsSheet onClose={() => setSettings(false)} /> : null}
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
  duo: { flexDirection: 'row', gap: 12, marginTop: 12 },
  mini: { flex: 1, borderWidth: 1, borderRadius: R.card, padding: 14 },
  lvl: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  exam: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: R.card, padding: 14, marginTop: 12 },
  examIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  goal: { borderWidth: 1, borderRadius: R.card, padding: 16 },
  bar: { height: 10, borderRadius: 5, overflow: 'hidden', marginVertical: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 2 },
  shieldRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  secRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 24, marginBottom: 12 },
  empty: { alignItems: 'center', paddingVertical: 24 },
});
