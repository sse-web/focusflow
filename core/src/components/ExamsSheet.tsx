import React, { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useT, type Key } from '../i18n';
import { daysBetween, examPlan, type Exam } from '../plan';
import { fmtMin } from '../report';
import { useStore } from '../store';
import { useStudy } from '../study';
import { R, useTheme } from '../theme';
import { fmtDate, toDateStr, useToday } from '../util/date';
import Chip from './Chip';
import FullSheet from './FullSheet';
import WallpaperSheet from './WallpaperSheet';

const fill = (s: string, v: Record<string, string>): string => Object.entries(v).reduce((a, [k, x]) => a.replace(`{${k}}`, x), s);
const round15 = (m: number): number => Math.min(720, Math.max(15, Math.round(m / 15) * 15));
const addDaysStr = (n: number): string => { const d = new Date(); d.setDate(d.getDate() + n); return toDateStr(d); };

/** Create an exam, or change one that exists. The study time is per day; the total is worked out from it. */
function ExamEditor({ exam, onClose }: { exam?: Exam; onClose: () => void }): React.ReactElement {
  const t = useTheme();
  const tr = useT();
  const today = useToday();
  const tags = useStore((s) => s.tags);
  const sessions = useStore((s) => s.sessions);
  const addExam = useStudy((s) => s.addExam);
  const updateExam = useStudy((s) => s.updateExam);
  // An older exam has only a total, so start from what its plan asks for each day.
  const startDaily = exam ? (exam.dailyMin && exam.dailyMin > 0 ? exam.dailyMin : round15(examPlan(exam, sessions, today).perDay)) : 120;
  const [name, setName] = useState(exam?.name ?? '');
  const [subject, setSubject] = useState(exam?.subject ?? tags[0]?.name ?? 'General');
  const [date, setDate] = useState(exam?.date ?? addDaysStr(30));
  const [daily, setDaily] = useState(startDaily);
  const startDay = exam ? toDateStr(new Date(exam.createdAt)) : today;
  const days = Math.max(1, daysBetween(startDay, date));
  const ok = name.trim().length > 0;
  const pick = (): void => DateTimePickerAndroid.open({
    value: new Date(date + 'T00:00:00'), mode: 'date', minimumDate: new Date(),
    onChange: (e, d) => { if (e.type === 'set' && d) setDate(toDateStr(d)); },
  });
  const save = (): void => {
    const body = { name: name.trim(), subject, date, dailyMin: daily, targetMin: daily * days };
    if (exam) updateExam(exam.id, body); else addExam(body);
    onClose();
  };
  const step = (delta: number) => (): void => setDaily((d) => round15(d + delta));

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <View style={[styles.box, { backgroundColor: t.bg, borderColor: t.border }]}>
          <Text style={{ color: t.text, fontSize: 20, fontWeight: '700', marginBottom: 12 }}>{exam ? tr('exam.editor.edit') : tr('exam.editor.new')}</Text>
          <TextInput value={name} onChangeText={setName} maxLength={40} placeholder={tr('exam.editor.name')} placeholderTextColor={t.muted}
            style={[styles.input, { backgroundColor: t.card, borderColor: t.border, color: t.text }]} />
          <Text style={[styles.lab, { color: t.muted }]}>{tr('exam.editor.subject')}</Text>
          <View style={styles.wrap}>{tags.map((x) => <Chip key={x.name} label={x.name} dot={x.color} selected={subject === x.name} onPress={(): void => setSubject(x.name)} />)}</View>
          <Text style={[styles.lab, { color: t.muted }]}>{tr('exam.editor.date')}</Text>
          <Pressable onPress={pick} style={[styles.input, styles.dateRow, { backgroundColor: t.card, borderColor: t.border }]}>
            <Text style={{ color: t.text, fontSize: 16 }}>{fmtDate(date)}</Text><Ionicons name="calendar-outline" size={20} color={t.primary} />
          </Pressable>
          <Text style={[styles.lab, { color: t.muted }]}>{tr('exam.editor.daily')}</Text>
          <View style={styles.step}>
            <Pressable onPress={step(-15)} accessibilityLabel="Less" style={[styles.btn, { borderColor: t.border, backgroundColor: t.card }]}><Ionicons name="remove" size={20} color={t.text} /></Pressable>
            <Text style={{ color: t.text, fontSize: 19, fontWeight: '700', minWidth: 110, textAlign: 'center' }}>{fmtMin(daily)}</Text>
            <Pressable onPress={step(15)} accessibilityLabel="More" style={[styles.btn, { borderColor: t.border, backgroundColor: t.card }]}><Ionicons name="add" size={20} color={t.text} /></Pressable>
          </View>
          <View style={[styles.wrap, { marginTop: 10 }]}>{[60, 120, 180, 240, 360].map((m) => <Chip key={m} label={fmtMin(m)} selected={daily === m} onPress={(): void => setDaily(m)} />)}</View>
          <Text style={{ color: t.muted, fontSize: 13, marginTop: 2 }}>{fill(tr('exam.editor.total'), { t: fmtMin(daily * days), n: String(days) })}</Text>
          <Pressable disabled={!ok} onPress={save} accessibilityRole="button" style={[styles.save, { backgroundColor: t.primary, opacity: ok ? 1 : 0.5 }]}>
            <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>{exam ? tr('exam.editor.save') : tr('exam.editor.create')}</Text>
          </Pressable>
          <Pressable onPress={onClose} style={{ alignItems: 'center', paddingVertical: 12 }}><Text style={{ color: t.muted, fontWeight: '600' }}>{tr('exam.cancel')}</Text></Pressable>
        </View>
      </View>
    </Modal>
  );
}

const STATUS: Record<string, { key: Key; color: 'ok' | 'warn' | 'danger' | 'muted' }> = {
  done: { key: 'exam.status.done', color: 'ok' }, ontrack: { key: 'exam.status.ontrack', color: 'ok' }, behind: { key: 'exam.status.behind', color: 'warn' },
  today: { key: 'exam.status.today', color: 'danger' }, past: { key: 'exam.status.past', color: 'muted' },
};

export default function ExamsSheet({ onClose }: { onClose: () => void }): React.ReactElement {
  const t = useTheme();
  const tr = useT();
  const today = useToday();
  const exams = useStudy((s) => s.exams);
  const removeExam = useStudy((s) => s.removeExam);
  const wallpaper = useStudy((s) => s.wallpaper);
  const sessions = useStore((s) => s.sessions);
  const tags = useStore((s) => s.tags);
  const [editing, setEditing] = useState<Exam | 'new' | null>(null);
  const [wp, setWp] = useState<Exam | null>(null);
  const sorted: Exam[] = [...exams].sort((a, b) => a.date.localeCompare(b.date));
  const color = (n: string): string => tags.find((x) => x.name === n)?.color ?? t.primary;
  const confirmDelete = (e: Exam): void => Alert.alert(tr('exam.deleteQ'), tr('exam.deleteD'), [
    { text: tr('exam.cancel'), style: 'cancel' },
    { text: tr('exam.delete'), style: 'destructive', onPress: (): void => removeExam(e.id) },
  ]);

  return (
    <FullSheet title={tr('exam.title')} onClose={onClose}>
      <Text style={{ color: t.muted, fontSize: 14.5, lineHeight: 21 }}>{tr('exam.intro')}</Text>
      <Pressable onPress={(): void => setEditing('new')} accessibilityRole="button" style={[styles.cta, { backgroundColor: t.primary }]}>
        <Ionicons name="add" size={20} color={t.onPrimary} /><Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>{tr('exam.add')}</Text>
      </Pressable>

      {sorted.map((e) => {
        const p = examPlan(e, sessions, today);
        const st = STATUS[p.status];
        const sc = st.color === 'muted' ? t.muted : t[st.color];
        const pct = Math.min(100, p.target > 0 ? (p.done / p.target) * 100 : 0);
        const hasWp = !!wallpaper && (wallpaper.examIds ?? [wallpaper.examId]).includes(e.id);
        return (
          <View key={e.id} style={[styles.card, { backgroundColor: t.card, borderColor: t.border }]}>
            <View style={styles.between}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={{ color: t.text, fontSize: 17, fontWeight: '700' }}>{e.name}</Text>
                <Text style={{ color: color(e.subject), fontWeight: '600', fontSize: 13, marginTop: 2 }}>{e.subject} · {fmtDate(e.date)}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ color: t.text, fontSize: 30, fontWeight: '700', letterSpacing: -1 }}>{Math.max(0, p.daysLeft)}</Text>
                <Text style={{ color: t.muted, fontSize: 12 }}>{p.daysLeft === 1 ? tr('exam.dayLeft') : tr('exam.daysLeft')}</Text>
              </View>
            </View>
            <View style={[styles.track, { backgroundColor: t.primarySoft }]}><View style={{ width: `${pct}%`, height: '100%', backgroundColor: t.primary, borderRadius: 5 }} /></View>
            <View style={styles.between}>
              <Text style={{ color: t.muted, fontSize: 13 }}>{fill(tr('exam.of'), { a: fmtMin(p.done), b: fmtMin(p.target) })}</Text>
              <Text style={{ color: sc, fontWeight: '700', fontSize: 13 }}>{tr(st.key)}</Text>
            </View>
            {p.status !== 'past' && p.status !== 'done' ? (
              <View style={[styles.today, { backgroundColor: t.primarySoft }]}>
                <Ionicons name="today-outline" size={18} color={t.primary} />
                <Text style={{ color: t.text, flex: 1 }}>
                  {p.todayLeft > 0 ? fill(tr('exam.todayLeft'), { t: fmtMin(p.todayLeft) }) : tr('exam.todayDone')} <Text style={{ color: t.muted }}>{fill(tr('exam.plan'), { p: fmtMin(p.perDay) })}</Text>
                </Text>
              </View>
            ) : null}
            {p.streak > 0 ? <Text style={{ color: t.ok, fontWeight: '600', fontSize: 13, marginTop: 10 }}>{fill(tr('exam.streak'), { n: String(p.streak) })}</Text> : null}

            <View style={styles.actions}>
              <Pressable onPress={(): void => setEditing(e)} accessibilityRole="button" accessibilityLabel={`${tr('exam.edit')} ${e.name}`} style={[styles.act, { backgroundColor: t.primarySoft }]}>
                <Ionicons name="create-outline" size={18} color={t.primary} /><Text style={{ color: t.primary, fontWeight: '700' }}>{tr('exam.edit')}</Text>
              </Pressable>
              <Pressable onPress={(): void => setWp(e)} accessibilityRole="button" accessibilityLabel={`${tr('wp.title')} ${e.name}`} style={[styles.act, { backgroundColor: hasWp ? t.primary : t.primarySoft }]}>
                <Ionicons name="image-outline" size={18} color={hasWp ? t.onPrimary : t.primary} /><Text style={{ color: hasWp ? t.onPrimary : t.primary, fontWeight: '700' }}>{tr('exam.wallpaper')}</Text>
              </Pressable>
              <Pressable onPress={(): void => confirmDelete(e)} accessibilityRole="button" accessibilityLabel={`${tr('exam.delete')} ${e.name}`} style={[styles.act, { borderWidth: 1, borderColor: t.border }]}>
                <Ionicons name="trash-outline" size={18} color={t.danger} />
              </Pressable>
            </View>
          </View>
        );
      })}
      {editing ? <ExamEditor exam={editing === 'new' ? undefined : editing} onClose={(): void => setEditing(null)} /> : null}
      {wp ? <WallpaperSheet exam={wp} onClose={(): void => setWp(null)} /> : null}
    </FullSheet>
  );
}

const styles = StyleSheet.create({
  cta: { marginTop: 16, height: 52, borderRadius: R.button - 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  card: { borderWidth: 1, borderRadius: R.card, padding: 16, marginTop: 14 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  track: { height: 10, borderRadius: 5, overflow: 'hidden', marginVertical: 12 },
  today: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14, marginTop: 12 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 14 },
  act: { flex: 1, height: 44, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 20 },
  box: { borderWidth: 1, borderRadius: R.hero, padding: 20 },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  dateRow: { flexDirection: 'row', justifyContent: 'space-between' },
  lab: { fontSize: 12, fontWeight: '600', letterSpacing: 1, marginTop: 16, marginBottom: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  step: { flexDirection: 'row', alignItems: 'center', gap: 10, justifyContent: 'center' },
  btn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  save: { height: 52, borderRadius: R.button - 2, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
});
