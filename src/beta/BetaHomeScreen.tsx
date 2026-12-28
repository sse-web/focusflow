import PluginSlot from '../components/PluginSlot';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../auth';
import AccountSheet from '../components/AccountSheet';
import SettingsSheet from '../components/SettingsSheet';
import ExamsSheet from '../components/ExamsSheet';
import UpdateSheet, { UpdateBanner } from '../components/UpdateSheet';
import HomeTimer from '../components/HomeTimer';
import ProgressSheet from '../components/ProgressSheet';
import { useProgressInfo } from '../progressStore';
import { addDaysTo, examPlan, mondayOf } from '../plan';
import { fmtMin } from '../report';
import { useStudy } from '../study';
import { useT } from '../i18n';
import { useNavigation } from '@react-navigation/native';
import { useStore } from '../store';
import { useTimer } from '../timer';
import { useSettings } from '../settings';
import { useTheme } from '../theme';
import { useUi } from '../ui';
import { useToday } from '../util/date';
import { avgRating, doneOn, minutesOn, sessionDay, streakDays } from '../stats';
import { useBlockCounts } from '../useBlockCounts';
import Chip from '../components/Chip';
import TaskCard from '../components/TaskCard';

const RANK = { high: 0, medium: 1, low: 2 } as const;
const RING = 78, STROKE = 7, RAD = (RING - STROKE) / 2, CIRC = 2 * Math.PI * RAD;

/** FocusFlow 4.0 Beta UI — Obsidian & Electric Indigo Bento Dashboard. */
export default function BetaHomeScreen() {
  const t = useTheme();
  const tr = useT();
  const [settings, setSettings] = useState(false);
  const [exams, setExams] = useState(false);
  const modules = useSettings((x) => x.modules);
  const [updates, setUpdates] = useState(false);
  const [progress, setProgress] = useState(false);
  const { info: lvl } = useProgressInfo();
  const examList = useStudy((s) => s.exams);
  const insets = useSafeAreaInsets();
  const nav = useNavigation<any>();
  const openPage = useUi((s) => s.openPage);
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
  const streak = useMemo(() => streakDays(sessions, today), [sessions, today]);
  const pct = Math.min(1, goal > 0 ? minutes / goal : 0);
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
    <ScrollView
      style={{ backgroundColor: t.bg }}
      contentContainerStyle={{ padding: 18, paddingTop: insets.top + 12, paddingBottom: 112 + insets.bottom }}
    >
      {/* Top Bar */}
      <View style={styles.top}>
        <View style={{ flex: 1 }}>
          <View style={styles.brandRow}>
            <Text style={{ color: t.muted, fontSize: 13, fontWeight: '600' }}>
              {greeting}{profile ? `, ${profile.name.split(' ')[0]}` : ''}
            </Text>
            <View style={[styles.betaBadge, { backgroundColor: t.primarySoft, borderColor: t.primary }]}>
              <Text style={{ color: t.primary, fontSize: 10, fontWeight: '800', letterSpacing: 0.6 }}>BETA UI</Text>
            </View>
          </View>
          <Text style={[styles.h, { color: t.text }]}>{tr('home.ready')}</Text>
        </View>
        <Pressable onPress={() => openPage('plugins')} hitSlop={8} accessibilityLabel="Extensions"
          style={[styles.iconBtn, { backgroundColor: t.primarySoft, marginRight: 8 }]}>
          <Ionicons name="extension-puzzle" size={19} color={t.primary} />
        </Pressable>
        <Pressable onPress={() => setSettings(true)} hitSlop={8} accessibilityLabel="Settings"
          style={[styles.iconBtn, card, { borderWidth: 1, marginRight: 8 }]}>
          <Ionicons name="settings-outline" size={19} color={t.text} />
        </Pressable>
        <Pressable onPress={() => setAccount(true)} hitSlop={8} accessibilityLabel="Account"
          style={[styles.iconBtn, { backgroundColor: t.primary }]}>
          {profile
            ? <Text style={{ color: t.onPrimary, fontWeight: '800', fontSize: 15 }}>{(profile.name || 'S').trim().charAt(0).toUpperCase()}</Text>
            : <Ionicons name="person" size={18} color={t.onPrimary} />}
        </Pressable>
      </View>

      <UpdateBanner onPress={() => setUpdates(true)} />
      <PluginSlot name="home.header" />

      {/* Glowing Hero Focus Bento Card */}
      <HomeTimer>
        <View style={[styles.hero, { backgroundColor: t.card, borderColor: t.primary }]}>
          <View style={styles.heroTop}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <View style={[styles.eyebrowPill, { backgroundColor: t.primarySoft }]}>
                <View style={[styles.dot, { backgroundColor: t.primary }]} />
                <Text style={{ color: t.primary, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 }}>{tr('home.next').toUpperCase()}</Text>
              </View>
              <Text style={{ color: t.text, fontSize: 18, fontWeight: '800', marginTop: 10 }} numberOfLines={1}>
                {active ? active.title : tr('home.free')}
              </Text>
              <Text style={{ color: t.muted, fontSize: 13, marginTop: 4 }}>
                {focusMin} min deep session · {minutes}/{goal}m today
              </Text>
            </View>
            <View style={{ width: RING, height: RING, alignItems: 'center', justifyContent: 'center' }}>
              <Svg width={RING} height={RING}>
                <Circle cx={RING / 2} cy={RING / 2} r={RAD} stroke={t.primarySoft} strokeWidth={STROKE} fill="none" />
                <Circle
                  cx={RING / 2} cy={RING / 2} r={RAD}
                  stroke={pct >= 1 ? t.ok : t.primary}
                  strokeWidth={STROKE} fill="none" strokeLinecap="round"
                  strokeDasharray={`${CIRC}`} strokeDashoffset={CIRC * (1 - pct)}
                  rotation={-90} origin={`${RING / 2}, ${RING / 2}`}
                />
              </Svg>
              <View style={StyleSheet.absoluteFill} pointerEvents="none">
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: t.text, fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{Math.round(pct * 100)}%</Text>
                </View>
              </View>
            </View>
          </View>

          <Pressable onPress={() => nav.navigate('Focus')} accessibilityRole="button" style={[styles.cta, { backgroundColor: t.primary }]}>
            <Ionicons name="play" size={18} color={t.onPrimary} />
            <Text style={{ color: t.onPrimary, fontWeight: '800', fontSize: 15.5 }}>{tr('home.start')} · {String(focusMin).padStart(2, '0')}:00</Text>
          </Pressable>
        </View>
      </HomeTimer>

      {/* 2x2 Bento KPI Grid */}
      <View style={styles.bentoGrid}>
        <View style={[styles.bentoTile, card]}>
          <View style={styles.tileHead}>
            <View style={[styles.miniIcon, { backgroundColor: t.primarySoft }]}><Ionicons name="time" size={16} color={t.primary} /></View>
            <Text style={{ color: t.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.6 }}>{tr('home.today').toUpperCase()}</Text>
          </View>
          <Text style={[styles.kpiVal, { color: t.text }]}>{minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`}</Text>
          <View style={[styles.miniBar, { backgroundColor: t.primarySoft }]}>
            <View style={{ width: `${Math.round(pct * 100)}%`, height: '100%', backgroundColor: pct >= 1 ? t.ok : t.primary, borderRadius: 4 }} />
          </View>
        </View>

        <View style={[styles.bentoTile, card]}>
          <View style={styles.tileHead}>
            <View style={[styles.miniIcon, { backgroundColor: 'rgba(251,191,36,0.16)' }]}><Ionicons name="flame" size={16} color={t.warn} /></View>
            <Text style={{ color: t.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.6 }}>{tr('home.streak').toUpperCase()}</Text>
          </View>
          <Text style={[styles.kpiVal, { color: t.text }]}>{streak}d</Text>
          <Text style={{ color: t.muted, fontSize: 12, marginTop: 4 }}>{done} {tr('home.done').toLowerCase()} today</Text>
        </View>

        <Pressable onPress={() => setProgress(true)} accessibilityRole="button" style={[styles.bentoTile, card]}>
          <View style={styles.tileHead}>
            <View style={[styles.miniIcon, { backgroundColor: 'rgba(16,185,129,0.16)' }]}><Ionicons name="leaf" size={16} color={t.ok} /></View>
            <Text style={{ color: t.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.6 }}>LVL {lvl.level}</Text>
          </View>
          <Text style={{ color: t.text, fontSize: 16, fontWeight: '800', marginTop: 10 }} numberOfLines={1}>{lvl.title}</Text>
          <Text style={{ color: t.muted, fontSize: 12, marginTop: 2 }}>{treesWeek} tree{treesWeek === 1 ? '' : 's'} this week</Text>
        </Pressable>

        <Pressable onPress={() => nav.navigate('Shield')} accessibilityRole="button" style={[styles.bentoTile, card]}>
          <View style={styles.tileHead}>
            <View style={[styles.miniIcon, { backgroundColor: t.primarySoft }]}><Ionicons name="shield-checkmark" size={16} color={t.primary} /></View>
            <Text style={{ color: t.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.6 }}>{tr('tab.shield').toUpperCase()}</Text>
          </View>
          <Text style={[styles.kpiVal, { color: t.text }]}>{blocked}</Text>
          <Text style={{ color: t.muted, fontSize: 12, marginTop: 4 }}>
            {rating !== null ? `★ ${rating.toFixed(1)}/5 avg` : 'Blocked today'}
          </Text>
        </Pressable>
      </View>

      {/* Daily Goal Chips Card */}
      <View style={[styles.goalCard, card]}>
        <View style={styles.secHead}>
          <Text style={{ color: t.text, fontWeight: '800', fontSize: 14.5 }}>{tr('home.goal')}</Text>
          <Text style={{ color: pct >= 1 ? t.ok : t.primary, fontWeight: '700', fontSize: 12.5 }}>{minutes} / {goal} min</Text>
        </View>
        <View style={styles.wrap}>
          {[60, 120, 180, 240].map((g) => <Chip key={g} label={`${g / 60}h`} selected={goal === g} onPress={() => setGoal(g)} />)}
        </View>
      </View>

      {modules.exams ? (
        <Pressable onPress={() => setExams(true)} accessibilityRole="button" style={[styles.exam, card]}>
          <View style={[styles.examIcon, { backgroundColor: t.primarySoft }]}><Ionicons name="school" size={20} color={t.primary} /></View>
          {nextExam ? (
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.text, fontWeight: '800', fontSize: 15 }} numberOfLines={1}>{nextExam.exam.name}</Text>
              <Text style={{ color: t.muted, fontSize: 12.5, marginTop: 2 }}>
                {nextExam.plan.daysLeft === 0 ? 'Exam today' : `${nextExam.plan.daysLeft} day${nextExam.plan.daysLeft === 1 ? '' : 's'} left`}
                {nextExam.plan.status === 'done' ? ' · target reached' : ` · ${nextExam.plan.todayLeft > 0 ? `${fmtMin(nextExam.plan.todayLeft)} today` : 'today done'}`}
              </Text>
            </View>
          ) : (
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.text, fontWeight: '800', fontSize: 15 }}>Exam planner</Text>
              <Text style={{ color: t.muted, fontSize: 12.5, marginTop: 2 }}>Plan your study target before an exam</Text>
            </View>
          )}
          <Ionicons name="chevron-forward" size={18} color={t.muted} />
        </Pressable>
      ) : null}

      <View style={{ marginTop: 12 }}>
        <PluginSlot name="home.quickActions" />
      </View>
      <PluginSlot name="home.cards" />

      {/* Up Next Section */}
      <View style={styles.secRow}>
        <Text style={{ color: t.text, fontSize: 16.5, fontWeight: '800' }}>{tr('home.upnext')}</Text>
        <Pressable onPress={() => nav.navigate('Tasks')} hitSlop={8}>
          <Text style={{ color: t.primary, fontWeight: '700', fontSize: 13 }}>{tr('home.seeall')}</Text>
        </Pressable>
      </View>
      {top.length === 0 ? (
        <View style={[styles.emptyCard, card]}>
          <Ionicons name={done ? 'checkmark-done-circle' : 'sparkles-outline'} size={34} color={done ? t.ok : t.primary} />
          <Text style={{ color: t.muted, marginTop: 8, textAlign: 'center', fontSize: 13.5 }}>
            {done ? 'Today is done. Great work.' : 'Nothing due today. Add a task in the Tasks tab.'}
          </Text>
        </View>
      ) : top.map((x) => <TaskCard key={x.id} task={x} today={today} expanded={false} mini onFocus={() => focus(x.id)} />)}

      <PluginSlot name="home.footer" />

      {progress ? <ProgressSheet onClose={() => setProgress(false)} /> : null}
      {updates ? <UpdateSheet onClose={() => setUpdates(false)} /> : null}
      {exams ? <ExamsSheet onClose={() => setExams(false)} /> : null}
      {settings ? <SettingsSheet onClose={() => setSettings(false)} /> : null}
      {account ? <AccountSheet onClose={() => setAccount(false)} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  betaBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, borderWidth: 1 },
  h: { fontSize: 26, fontWeight: '800', letterSpacing: -0.6, marginTop: 3 },
  iconBtn: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  hero: { borderWidth: 1.2, borderRadius: 28, padding: 20 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrowPill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  cta: { marginTop: 18, height: 52, borderRadius: 999, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  bentoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  bentoTile: { width: '48.3%', borderWidth: 1, borderRadius: 22, padding: 15 },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  miniIcon: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  kpiVal: { fontSize: 26, fontWeight: '800', letterSpacing: -0.6, marginTop: 10, fontVariant: ['tabular-nums'] },
  miniBar: { height: 6, borderRadius: 4, overflow: 'hidden', marginTop: 8 },
  goalCard: { borderWidth: 1, borderRadius: 22, padding: 15, marginTop: 12 },
  secHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  exam: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 22, padding: 14, marginTop: 12 },
  examIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  secRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 20, marginBottom: 10 },
  emptyCard: { borderWidth: 1, borderRadius: 22, padding: 24, alignItems: 'center' },
});
