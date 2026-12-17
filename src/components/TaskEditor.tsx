import React, { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import type { Priority, Task } from '../types';
import { uid, useStore } from '../store';
import { useTheme } from '../theme';
import { addDays, fmtDate, toDateStr, todayStr } from '../util/date';
import Chip from './Chip';

const PALETTE = ['#E11D48', '#F59E0B', '#84CC16', '#14B8A6', '#3B82F6', '#8B5CF6', '#EC4899', '#78716C'];

interface Props { task: Task; isNew: boolean; onClose: () => void; onSave: (t: Task, isNew: boolean) => void }

export default function TaskEditor({ task, isNew, onClose, onSave }: Props) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const tags = useStore((s) => s.tags);
  const addTag = useStore((s) => s.addTag);
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes);
  const [priority, setPriority] = useState<Priority>(task.priority);
  const [tag, setTag] = useState(task.subjectTag);
  const [due, setDue] = useState<string | null>(task.dueDate);
  const [mins, setMins] = useState(task.estimatedMinutes ? String(task.estimatedMinutes) : '');
  const [poms, setPoms] = useState(task.estimatedPomodoros ? String(task.estimatedPomodoros) : '');
  const [subs, setSubs] = useState(task.subtasks);
  const [newSub, setNewSub] = useState('');
  const [adding, setAdding] = useState(false);
  const [tagName, setTagName] = useState('');
  const [tagColor, setTagColor] = useState(PALETTE[0]);
  const [error, setError] = useState(false);

  const today = todayStr(), tomorrow = addDays(1);
  const custom = !!due && due !== today && due !== tomorrow;

  const pickDate = () =>
    DateTimePickerAndroid.open({
      value: due ? new Date(due + 'T00:00:00') : new Date(), mode: 'date',
      onChange: (e, d) => { if (e.type === 'set' && d) setDue(toDateStr(d)); },
    });

  const createTag = () => {
    const name = tagName.trim().slice(0, 20);
    if (!name) return;
    addTag({ name, color: tagColor });
    setTag(name); setAdding(false); setTagName('');
  };

  const addSub = () => {
    const s = newSub.trim();
    if (s) { setSubs([...subs, { id: uid(), title: s, isCompleted: false }]); setNewSub(''); }
  };

  const save = () => {
    if (!title.trim()) { setError(true); return; }
    onSave({
      ...task, title: title.trim(), notes: notes.trim(), priority, subjectTag: tag, dueDate: due,
      estimatedMinutes: parseInt(mins, 10) > 0 ? parseInt(mins, 10) : null,
      estimatedPomodoros: parseInt(poms, 10) > 0 ? parseInt(poms, 10) : null,
      subtasks: subs.filter((s) => s.title.trim()),
    }, isNew);
  };

  const input = [styles.input, { backgroundColor: t.card, borderColor: t.border, color: t.text }];
  const label = [styles.label, { color: t.muted }];

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <View style={[styles.sheet, { backgroundColor: t.bg, paddingBottom: 16 + insets.bottom }]}>
          <View style={styles.head}>
            <Text style={[styles.h, { color: t.text }]}>{isNew ? 'New task' : 'Edit task'}</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close"><Ionicons name="close" size={24} color={t.muted} /></Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }}>
            <Text style={label}>Title</Text>
            <TextInput value={title} onChangeText={(v) => { setTitle(v); setError(false); }} maxLength={120} placeholder="What do you need to do?"
              placeholderTextColor={t.muted} style={[...input, error && { borderColor: t.danger }]} />
            <Text style={label}>Notes</Text>
            <TextInput value={notes} onChangeText={setNotes} multiline maxLength={400} placeholderTextColor={t.muted} style={[...input, { minHeight: 64 }]} />

            <Text style={label}>Priority</Text>
            <View style={styles.wrap}>
              {(['low', 'medium', 'high'] as Priority[]).map((p) => <Chip key={p} label={p} selected={priority === p} onPress={() => setPriority(p)} />)}
            </View>

            <Text style={label}>Subject</Text>
            <View style={styles.wrap}>
              {tags.map((x) => <Chip key={x.name} label={x.name} dot={x.color} selected={tag === x.name} onPress={() => setTag(x.name)} />)}
              <Chip label="+ New" onPress={() => setAdding(!adding)} />
            </View>
            {adding ? (
              <View style={{ gap: 10, marginBottom: 6 }}>
                <TextInput value={tagName} onChangeText={setTagName} placeholder="Subject name" maxLength={20} placeholderTextColor={t.muted} style={input} />
                <View style={styles.wrap}>
                  {PALETTE.map((c) => (
                    <Pressable key={c} onPress={() => setTagColor(c)} style={[styles.swatch, { backgroundColor: c, borderWidth: tagColor === c ? 3 : 0, borderColor: t.text }]} />
                  ))}
                </View>
                <Pressable onPress={createTag} style={[styles.btn, { backgroundColor: t.primary }]}><Text style={{ color: t.onPrimary, fontWeight: '700' }}>Add subject</Text></Pressable>
              </View>
            ) : null}

            <Text style={label}>Due</Text>
            <View style={styles.wrap}>
              <Chip label="Today" selected={due === today} onPress={() => setDue(today)} />
              <Chip label="Tomorrow" selected={due === tomorrow} onPress={() => setDue(tomorrow)} />
              <Chip label={custom ? '📅 ' + fmtDate(due!) : 'Pick date'} selected={custom} onPress={pickDate} />
              <Chip label="No date" selected={due === null} onPress={() => setDue(null)} />
            </View>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={label}>Target minutes</Text>
                <TextInput value={mins} onChangeText={(v) => setMins(v.replace(/\D/g, ''))} keyboardType="number-pad" style={input} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={label}>Target 🍅</Text>
                <TextInput value={poms} onChangeText={(v) => setPoms(v.replace(/\D/g, ''))} keyboardType="number-pad" style={input} />
              </View>
            </View>

            <Text style={label}>Subtasks</Text>
            {subs.map((s, i) => (
              <View key={s.id} style={styles.subRow}>
                <TextInput value={s.title} onChangeText={(v) => setSubs(subs.map((x, j) => (j === i ? { ...x, title: v } : x)))} style={[...input, { flex: 1 }]} />
                <Pressable onPress={() => setSubs(subs.filter((_, j) => j !== i))} hitSlop={8} accessibilityLabel="Remove subtask">
                  <Ionicons name="close-circle" size={22} color={t.muted} />
                </Pressable>
              </View>
            ))}
            <View style={styles.subRow}>
              <TextInput value={newSub} onChangeText={setNewSub} onSubmitEditing={addSub} placeholder="Add a subtask" placeholderTextColor={t.muted} style={[...input, { flex: 1 }]} returnKeyType="done" />
              <Pressable onPress={addSub} hitSlop={8} accessibilityLabel="Add subtask"><Ionicons name="add-circle" size={26} color={t.primary} /></Pressable>
            </View>
          </ScrollView>
          <View style={styles.foot}>
            <Pressable onPress={onClose} style={[styles.btn, { borderWidth: 1, borderColor: t.border }]}><Text style={{ color: t.text, fontWeight: '600' }}>Cancel</Text></Pressable>
            <Pressable onPress={save} style={[styles.btn, { backgroundColor: t.primary }]}><Text style={{ color: t.onPrimary, fontWeight: '700' }}>Save</Text></Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '92%', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  h: { fontSize: 20, fontWeight: '700' },
  label: { fontSize: 13, fontWeight: '600', marginTop: 12, marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  swatch: { width: 32, height: 32, borderRadius: 16, marginRight: 10, marginBottom: 8 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  foot: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, paddingTop: 10 },
  btn: { paddingHorizontal: 18, paddingVertical: 11, borderRadius: 10, alignItems: 'center' },
});
