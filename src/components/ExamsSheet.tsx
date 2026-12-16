import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { examPlan, type Exam } from '../plan';
import { fmtMin } from '../report';
import { useStore } from '../store';
import { useStudy } from '../study';
import { R, useTheme } from '../theme';
import { addDays, fmtDate, toDateStr, useToday } from '../util/date';
import Chip from './Chip';
import FullSheet from './FullSheet';

function ExamEditor({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const tags = useStore((s) => s.tags);
  const addExam = useStudy((s) => s.addExam);
  const [name, setName] = useState('');
  const [subject, setSubject] = useState(tags[0]?.name ?? 'General');
  const [date, setDate] = useState(addDays(14));
  const [hours, setHours] = useState(10);
  const ok = name.trim().length > 0;
  const pick = () => DateTimePickerAndroid.open({
    value: new Date(date + 'T00:00:00'), mode: 'date', minimumDate: new Date(),
    onChange: (e, d) => { if (e.type === 'set' && d) setDate(toDateStr(d)); },
  });
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <View style={[styles.box, { backgroundColor: t.bg, borderColor: t.border }]}>
          <Text style={{ color: t.text, fontSize: 20, fontWeight: '700', marginBottom: 12 }}>New exam</Text>
          <TextInput value={name} onChangeText={setName} maxLength={40} placeholder="Exam name, for example Chemistry midterm" placeholderTextColor={t.muted}
            style={[styles.input, { backgroundColor: t.card, borderColor: t.border, color: t.text }]} />
          <Text style={[styles.lab, { color: t.muted }]}>SUBJECT</Text>
          <View style={styles.wrap}>{tags.map((x) => <Chip key={x.name} label={x.name} dot={x.color} selected={subject === x.name} onPress={() => setSubject(x.name)} />)}</View>
          <Text style={[styles.lab, { color: t.muted }]}>EXAM DATE</Text>
          <Pressable onPress={pick} style={[styles.input, { backgroundColor: t.card, borderColor: t.border, flexDirection: 'row', justifyContent: 'space-between' }]}>
            <Text style={{ color: t.text, fontSize: 16 }}>{fmtDate(date)}</Text><Ionicons name="calendar-outline" size={20} color={t.primary} />
          </Pressable>
          <Text style={[styles.lab, { color: t.muted }]}>STUDY TIME NEEDED</Text>
          <View style={styles.step}>
            <Pressable onPress={() => setHours(Math.max(1, hours - 1))} accessibilityLabel="Less" style={[styles.btn, { borderColor: t.border, backgroundColor: t.card }]}><Ionicons name="remove" size={20} color={t.text} /></Pressable>
            <Text style={{ color: t.text, fontSize: 18, fontWeight: '700', width: 90, textAlign: 'center' }}>{hours} hours</Text>
            <Pressable onPress={() => setHours(Math.min(100, hours + 1))} accessibilityLabel="More" style={[styles.btn, { borderColor: t.border, backgroundColor: t.card }]}><Ionicons name="add" size={20} color={t.text} /></Pressable>
          </View>
          <Pressable disabled={!ok} onPress={() => { addExam({ name: name.trim(), subject, date, targetMin: hours * 60 }); onClose(); }} accessibilityRole="button"
            style={[styles.save, { backgroundColor: t.primary, opacity: ok ? 1 : 0.5 }]}>
            <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>Create plan</Text>
          </Pressable>
          <Pressable onPress={onClose} style={{ alignItems: 'center', paddingVertical: 12 }}><Text style={{ color: t.muted, fontWeight: '600' }}>Cancel</Text></Pressable>
        </View>
      </View>
    </Modal>
  );
}

const STATUS: Record<string, { label: string; color: 'ok' | 'warn' | 'danger' | 'muted' }> = {
  done: { label: 'Target reached', color: 'ok' }, ontrack: { label: 'On track', color: 'ok' }, behind: { label: 'Behind plan', color: 'warn' },
  today: { label: 'Exam today', color: 'danger' }, past: { label: 'Finished', color: 'muted' },
};

export default function ExamsSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const today = useToday();
  const exams = useStudy((s) => s.exams);
  const removeExam = useStudy((s) => s.removeExam);
  const sessions = useStore((s) => s.sessions);
  const tags = useStore((s) => s.tags);
  const [adding, setAdding] = useState(false);
  const sorted: Exam[] = [...exams].sort((a, b) => a.date.localeCompare(b.date));
  const color = (n: string) => tags.find((x) => x.name === n)?.color ?? t.primary;

  return (
    <FullSheet title="Exam planner" onClose={onClose}>
      <Text style={{ color: t.muted, fontSize: 14.5, lineHeight: 21 }}>
        Add an exam and how long you need to prepare. FocusFlow spreads that time over the days left and counts the focus sessions you log for the subject.
      </Text>
      <Pressable onPress={() => setAdding(true)} accessibilityRole="button" style={[styles.cta, { backgroundColor: t.primary }]}>
        <Ionicons name="add" size={20} color={t.onPrimary} /><Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>Add exam</Text>
      </Pressable>

      {sorted.map((e) => {
        const p = examPlan(e, sessions, today);
        const st = STATUS[p.status];
        const sc = st.color === 'muted' ? t.muted : t[st.color];
        const pct = Math.min(100, (p.done / e.targetMin) * 100);
        return (
          <View key={e.id} style={[styles.card, { backgroundColor: t.card, borderColor: t.border }]}>
            <View style={styles.between}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={{ color: t.text, fontSize: 17, fontWeight: '700' }}>{e.name}</Text>
                <Text style={{ color: color(e.subject), fontWeight: '600', fontSize: 13, marginTop: 2 }}>{e.subject} · {fmtDate(e.date)}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ color: t.text, fontSize: 30, fontWeight: '700', letterSpacing: -1 }}>{Math.max(0, p.daysLeft)}</Text>
                <Text style={{ color: t.muted, fontSize: 12 }}>{p.daysLeft === 1 ? 'day left' : 'days left'}</Text>
              </View>
            </View>
            <View style={[styles.track, { backgroundColor: t.primarySoft }]}><View style={{ width: `${pct}%`, height: '100%', backgroundColor: t.primary, borderRadius: 5 }} /></View>
            <View style={styles.between}>
              <Text style={{ color: t.muted, fontSize: 13 }}>{fmtMin(p.done)} of {fmtMin(e.targetMin)}</Text>
              <Text style={{ color: sc, fontWeight: '700', fontSize: 13 }}>{st.label}</Text>
            </View>
            {p.status !== 'past' && p.status !== 'done' ? (
              <View style={[styles.today, { backgroundColor: t.primarySoft }]}>
                <Ionicons name="today-outline" size={18} color={t.primary} />
                <Text style={{ color: t.text, flex: 1 }}>
                  {p.todayLeft > 0 ? `Study ${fmtMin(p.todayLeft)} more today` : 'Today\'s target is done'} <Text style={{ color: t.muted }}>(plan: {fmtMin(p.perDay)} a day)</Text>
                </Text>
              </View>
            ) : null}
            <Pressable onPress={() => removeExam(e.id)} hitSlop={8} accessibilityLabel={`Delete ${e.name}`} style={{ alignSelf: 'flex-end', marginTop: 10 }}>
              <Text style={{ color: t.danger, fontWeight: '600', fontSize: 13 }}>Delete</Text>
            </Pressable>
          </View>
        );
      })}
      {adding ? <ExamEditor onClose={() => setAdding(false)} /> : null}
    </FullSheet>
  );
}

const styles = StyleSheet.create({
  cta: { marginTop: 16, height: 52, borderRadius: R.button - 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  card: { borderWidth: 1, borderRadius: R.card, padding: 16, marginTop: 14 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  track: { height: 10, borderRadius: 5, overflow: 'hidden', marginVertical: 12 },
  today: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14, marginTop: 12 },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 20 },
  box: { borderWidth: 1, borderRadius: R.hero, padding: 20 },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  lab: { fontSize: 12, fontWeight: '600', letterSpacing: 1, marginTop: 16, marginBottom: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  step: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  btn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  save: { height: 52, borderRadius: R.button - 2, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
});
