import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useStore } from '../store';
import { R, useTheme } from '../theme';
import type { Card } from '../types';
import FullSheet from './FullSheet';

/** Notes and flashcards for one task. Cards come back for review on a simple schedule (1, 3, 7, 14 days). */
export default function TaskStudySheet({ taskId, onClose }: { taskId: string; onClose: () => void }) {
  const t = useTheme();
  const task = useStore((s) => s.tasks.find((x) => x.id === taskId));
  const setNotes = useStore((s) => s.setNotes);
  const addCard = useStore((s) => s.addCard);
  const removeCard = useStore((s) => s.removeCard);
  const gradeCard = useStore((s) => s.gradeCard);
  const [notes, setLocal] = useState(task?.notes ?? '');
  const [q, setQ] = useState('');
  const [a, setA] = useState('');
  const [queue, setQueue] = useState<Card[] | null>(null);
  const [i, setI] = useState(0);
  const [flip, setFlip] = useState(false);
  const [right, setRight] = useState(0);
  const latest = useRef(notes);
  latest.current = notes;
  useEffect(() => () => { if (task && latest.current !== task.notes) setNotes(taskId, latest.current); }, []); // save notes when closing

  if (!task) return null;
  const cards = task.cards ?? [];
  const due = cards.filter((c) => c.due <= Date.now());
  const input = [styles.input, { backgroundColor: t.card, borderColor: t.border, color: t.text }];
  const close = () => { setNotes(taskId, latest.current); onClose(); };

  const start = (list: Card[]) => { setQueue(list); setI(0); setFlip(false); setRight(0); };
  const grade = (knew: boolean) => {
    if (!queue) return;
    gradeCard(taskId, queue[i].id, knew);
    if (knew) setRight((r) => r + 1);
    setFlip(false); setI(i + 1);
  };

  if (queue) {
    const done = i >= queue.length;
    const c = queue[i];
    return (
      <FullSheet title="Review cards" onClose={() => setQueue(null)}>
        {done ? (
          <View style={{ alignItems: 'center', marginTop: 40 }}>
            <Ionicons name="checkmark-circle-outline" size={64} color={t.ok} />
            <Text style={{ color: t.text, fontSize: 22, fontWeight: '700', marginTop: 12 }}>Review done</Text>
            <Text style={{ color: t.muted, marginTop: 6 }}>You knew {right} of {queue.length}. Missed cards come back soon.</Text>
            <Pressable onPress={() => setQueue(null)} style={[styles.cta, { backgroundColor: t.primary, alignSelf: 'stretch' }]}><Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>Back</Text></Pressable>
          </View>
        ) : (
          <>
            <Text style={{ color: t.muted, textAlign: 'center', marginBottom: 12 }}>Card {i + 1} of {queue.length}</Text>
            <Pressable onPress={() => setFlip(!flip)} accessibilityRole="button" accessibilityLabel="Flip card"
              style={[styles.big, { backgroundColor: flip ? t.primarySoft : t.card, borderColor: flip ? t.primary : t.border }]}>
              <Text style={{ color: t.muted, fontSize: 12, letterSpacing: 1, fontWeight: '600' }}>{flip ? 'ANSWER' : 'QUESTION'}</Text>
              <Text style={{ color: t.text, fontSize: 22, fontWeight: '600', textAlign: 'center', marginTop: 12 }}>{flip ? c.a : c.q}</Text>
              {!flip ? <Text style={{ color: t.muted, marginTop: 18, fontSize: 13 }}>Tap to show the answer</Text> : null}
            </Pressable>
            {flip ? (
              <View style={styles.row}>
                <Pressable onPress={() => grade(false)} style={[styles.grade, { borderColor: t.border, backgroundColor: t.card }]}><Text style={{ color: t.danger, fontWeight: '700', fontSize: 16 }}>Again</Text></Pressable>
                <Pressable onPress={() => grade(true)} style={[styles.grade, { backgroundColor: t.primary, borderColor: t.primary }]}><Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>Got it</Text></Pressable>
              </View>
            ) : null}
          </>
        )}
      </FullSheet>
    );
  }

  return (
    <FullSheet title={task.title.length > 26 ? task.title.slice(0, 26) + '…' : task.title} onClose={close}>
      <Text style={[styles.lab, { color: t.muted, marginTop: 4 }]}>NOTES</Text>
      <TextInput value={notes} onChangeText={setLocal} onBlur={() => setNotes(taskId, notes)} multiline maxLength={4000} textAlignVertical="top"
        placeholder="Key points, formulas, things to remember…" placeholderTextColor={t.muted} style={[...input, { minHeight: 140 }]} />

      <View style={styles.between}>
        <Text style={[styles.lab, { color: t.muted }]}>FLASHCARDS ({cards.length})</Text>
      </View>
      {cards.length > 0 ? (
        <Pressable onPress={() => start(due.length ? due : cards)} accessibilityRole="button" style={[styles.cta, { backgroundColor: t.primary, marginTop: 0 }]}>
          <Ionicons name="albums-outline" size={20} color={t.onPrimary} />
          <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>{due.length ? `Review ${due.length} due` : 'Nothing due. Review all'}</Text>
        </Pressable>
      ) : null}

      <View style={[styles.form, { backgroundColor: t.card, borderColor: t.border }]}>
        <TextInput value={q} onChangeText={setQ} maxLength={200} placeholder="Question" placeholderTextColor={t.muted} style={input} />
        <TextInput value={a} onChangeText={setA} maxLength={400} placeholder="Answer" placeholderTextColor={t.muted} style={[...input, { marginTop: 8 }]} />
        <Pressable disabled={!q.trim() || !a.trim()} onPress={() => { addCard(taskId, q, a); setQ(''); setA(''); }} accessibilityRole="button"
          style={[styles.add, { backgroundColor: t.primarySoft, opacity: q.trim() && a.trim() ? 1 : 0.5 }]}>
          <Text style={{ color: t.primary, fontWeight: '700' }}>Add card</Text>
        </Pressable>
      </View>

      {cards.map((c) => (
        <View key={c.id} style={[styles.item, { borderColor: t.border }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.text, fontWeight: '600' }}>{c.q}</Text>
            <Text style={{ color: t.muted, marginTop: 2 }}>{c.a}</Text>
          </View>
          <Pressable onPress={() => removeCard(taskId, c.id)} hitSlop={10} accessibilityLabel="Delete card"><Ionicons name="trash-outline" size={20} color={t.danger} /></Pressable>
        </View>
      ))}
    </FullSheet>
  );
}

const styles = StyleSheet.create({
  lab: { fontSize: 12, fontWeight: '600', letterSpacing: 1, marginTop: 22, marginBottom: 10 },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15.5 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cta: { height: 52, borderRadius: R.button - 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 20 },
  form: { borderWidth: 1, borderRadius: R.card, padding: 12, marginTop: 14 },
  add: { height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  big: { minHeight: 240, borderWidth: 1, borderRadius: 28, padding: 24, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: 12, marginTop: 18 },
  grade: { flex: 1, height: 54, borderRadius: R.button - 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
