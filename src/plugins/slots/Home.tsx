import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FocusGuard } from '../../../modules/focus-guard';
import AppTimerSheet from '../../components/AppTimerSheet';
import WallpaperSheet from '../../components/WallpaperSheet';
import { toDateStr } from '../../util/date';
import { habitStreak, progress } from '../../extras/logic';
import { uid, useExtras } from '../../extras/store';
import { Button, Card } from '../../extras/ui';
import { useShield } from '../../shield';
import { useStudy } from '../../study';
import { R, useTheme } from '../../theme';
import { focusActive, useTimer } from '../../timer';
import { useUi, type Page } from '../../ui';

const open = (p: Page) => useUi.getState().openPage(p);

function Summary({ page, title, text }: { page: Page; title: string; text: string }) {
  const t = useTheme();
  return (
    <Pressable onPress={() => open(page)} accessibilityRole="button">
      <Card><Text style={{ color: t.text, fontWeight: '700', fontSize: 15.5 }}>{title}</Text><Text style={{ color: t.muted, fontSize: 13, marginTop: 2 }}>{text}</Text></Card>
    </Pressable>
  );
}

/** home.quickActions: sits beside the level card. */
export function FriendsCard() {
  const t = useTheme();
  return (
    <Pressable onPress={() => open('rooms')} accessibilityRole="button" style={{ flex: 1, borderWidth: 1, borderRadius: R.card, padding: 14, backgroundColor: t.card, borderColor: t.border }}>
      <View style={{ width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: t.primarySoft }}><Ionicons name="people-outline" size={20} color={t.primary} /></View>
      <Text style={{ color: t.text, fontWeight: '700', marginTop: 10 }}>Friends</Text>
      <Text style={{ color: t.muted, fontSize: 12.5, marginTop: 2 }}>Leaderboard and groups</Text>
    </Pressable>
  );
}

export function HabitsCard() {
  const habits = useExtras((s) => s.habits);
  const today = toDateStr(new Date());
  if (!habits.length) return null;
  return <Summary page="habits" title="Daily routine" text={`${habits.filter((h) => h.done.includes(today)).length} of ${habits.length} done today`} />;
}
export function RevisionCard() {
  const notes = useExtras((s) => s.notes);
  const due = notes.filter((n) => n.due <= toDateStr(new Date())).length;
  return due ? <Summary page="revision" title="Revision" text={`${due} due today`} /> : null;
}
export function SyllabusCard() {
  const chapters = useExtras((s) => s.chapters);
  return chapters.length ? <Summary page="syllabus" title="Syllabus" text={`${Math.round(progress(chapters) * 100)}% of ${chapters.length} chapters done`} /> : null;
}

/** report.sections */
export function HabitsReport() {
  const t = useTheme();
  const habits = useExtras((s) => s.habits);
  const today = toDateStr(new Date());
  if (!habits.length) return null;
  return (
    <Card>
      <Text style={{ color: t.text, fontWeight: '700' }}>Daily routine</Text>
      {habits.map((h) => <Text key={h.id} style={{ color: t.muted, marginTop: 4 }}>{h.name}: {habitStreak(h.done, today)}-day streak</Text>)}
    </Card>
  );
}

/** task.actions */
export function AddToRevision({ task }: { task: { title: string; subjectTag?: string } }) {
  const added = useExtras((s) => s.notes.some((n) => n.q === task.title));
  return <Button soft disabled={added} label={added ? 'In revision' : 'Revise later'} onPress={() => useExtras.setState((s) => ({ notes: [{ id: uid(), kind: 'card' as const, subject: task.subjectTag ?? '', q: task.title, a: '', box: 0, due: toDateStr(new Date()) }, ...s.notes] }))} />;
}

/** analytics.cards */
export function PickupsCard() {
  const [data] = useState(() => FocusGuard.pickups());
  if (!data) return null;
  return <Summary page="pickups" title="Phone pickups today" text={`${data.pickups} pickups · ${data.apps.reduce((a, x) => a + x.minutes, 0)} min in other apps`} />;
}

export function TimeLockPage({ onClose }: { onClose: () => void }) {
  const strict = useShield((s) => s.strict);
  const timer = useTimer();
  return <AppTimerSheet locked={strict && focusActive(timer)} onClose={onClose} />;
}

/** exams.actions */
export function ExamWallpaperButton({ examId }: { examId: string }) {
  const exam = useStudy((s) => s.exams.find((e) => e.id === examId));
  const [show, setShow] = useState(false);
  if (!exam) return null;
  return (
    <View style={{ marginTop: 8 }}>
      <Button soft label="Countdown wallpaper" onPress={() => setShow(true)} />
      {show ? <WallpaperSheet exam={exam} onClose={() => setShow(false)} /> : null}
    </View>
  );
}

/** settings.rows */
export function ThemeRow() {
  return <View style={{ marginTop: 10 }}><Button soft label="Theme" onPress={() => open('themes')} /></View>;
}
