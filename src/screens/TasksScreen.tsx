import PluginSlot from '../components/PluginSlot';
import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import type { Filter, Task } from '../types';
import { newTask, useStore, visibleTasks } from '../store';
import { useTheme } from '../theme';
import { useTimer } from '../timer';
import { addDays, todayStr, useToday } from '../util/date';
import Chip from '../components/Chip';
import TaskCard from '../components/TaskCard';
import TaskEditor from '../components/TaskEditor';

const FILTERS: [Filter, string][] = [['today', 'Today'], ['upcoming', 'Upcoming'], ['all', 'All'], ['completed', 'Completed']];

function emptyCopy(f: Filter, doneToday: number): [string, string, string] {
  if (f === 'today' && doneToday) return ['🎉', 'All clear for today', `You finished ${doneToday} task${doneToday > 1 ? 's' : ''}. Rest up or get ahead.`];
  if (f === 'today') return ['🌤', 'Nothing due today', 'Add a task above to plan your day.'];
  if (f === 'upcoming') return ['🗓', 'Nothing upcoming', 'Plan ahead with a future due date.'];
  if (f === 'completed') return ['🌱', 'No completed tasks yet', 'Finished tasks will show up here.'];
  return ['✨', 'Your list is empty', 'Type a title above and press Enter.'];
}

export default function TasksScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const nav = useNavigation<any>();
  const today = useToday();
  const tasks = useStore((s) => s.tasks);
  const tags = useStore((s) => s.tags);
  const filter = useStore((s) => s.filter);
  const tag = useStore((s) => s.tag);
  const { setFilter, setTag, setActive, quickAdd, saveTask, remove, undoRemove, swapOrder } = useStore.getState();
  const [quick, setQuick] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [editor, setEditor] = useState<{ task: Task; isNew: boolean } | null>(null);
  const [toast, setToast] = useState<{ msg: string; undo?: () => void } | null>(null);

  const list = useMemo(() => visibleTasks(tasks, filter, tag, today), [tasks, filter, tag, today]);
  const doneToday = tasks.filter((x) => x.isCompleted && x.completedAt && new Date(x.completedAt).toDateString() === new Date().toDateString()).length;

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(id);
  }, [toast]);

  const submit = () => { quickAdd(quick); setQuick(''); };
  const create = () => setEditor({
    isNew: true,
    task: newTask({ subjectTag: tag ?? 'General', dueDate: filter === 'today' ? todayStr() : filter === 'upcoming' ? addDays(1) : null }),
  });
  const move = (id: string, dir: -1 | 1) => {
    const i = list.findIndex((x) => x.id === id), j = i + dir;
    if (i >= 0 && j >= 0 && j < list.length) swapOrder(list[i].id, list[j].id);
  };
  const del = (id: string) => { remove(id); setToast({ msg: 'Task deleted', undo: undoRemove }); };
  const focus = (id: string) => { setActive(id); void useTimer.getState().quickStart(); nav.navigate('Focus'); };
  const [icon, head, body] = emptyCopy(filter, doneToday);

  const header = (
    <View>
      <Text style={[styles.title, { color: t.text }]}>Tasks</Text>
      <PluginSlot name="tasks.header" />
      <View style={styles.quick}>
        <TextInput
          value={quick} onChangeText={setQuick} onSubmitEditing={submit} returnKeyType="done" blurOnSubmit={false}
          placeholder="Add a task and press Enter…" placeholderTextColor={t.muted} maxLength={120}
          style={[styles.input, { backgroundColor: t.card, borderColor: t.border, color: t.text }]}
        />
        <Pressable onPress={create} accessibilityLabel="Add with details" style={[styles.add, { backgroundColor: t.primary }]}>
          <Ionicons name="options" size={20} color={t.onPrimary} />
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {FILTERS.map(([k, l]) => <Chip key={k} label={l} selected={filter === k} onPress={() => setFilter(k)} />)}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Chip label="All subjects" selected={tag === null} onPress={() => setTag(null)} />
        {tags.map((x) => <Chip key={x.name} label={x.name} dot={x.color} selected={tag === x.name} onPress={() => setTag(tag === x.name ? null : x.name)} />)}
      </ScrollView>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
      <FlatList
        data={list}
        keyExtractor={(x) => x.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingBottom: 90 }}
        ListHeaderComponent={header}
        ListFooterComponent={<PluginSlot name="tasks.footer" />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={{ fontSize: 40 }}>{icon}</Text>
            <Text style={{ color: t.text, fontSize: 17, fontWeight: '700', marginTop: 6 }}>{head}</Text>
            <Text style={{ color: t.muted, marginTop: 2, textAlign: 'center' }}>{body}</Text>
          </View>
        }
        renderItem={({ item }) => (
          <TaskCard
            task={item} today={today} expanded={!!open[item.id]}
            onExpand={() => setOpen((o) => ({ ...o, [item.id]: !o[item.id] }))}
            onFocus={() => focus(item.id)}
            onEdit={() => setEditor({ task: item, isNew: false })}
            onDelete={() => del(item.id)}
            onMove={(d) => move(item.id, d)}
          />
        )}
      />
      {toast ? (
        <View style={[styles.toast, { backgroundColor: t.text }]}>
          <Text style={{ color: t.bg, flex: 1 }}>{toast.msg}</Text>
          {toast.undo ? <Pressable onPress={() => { toast.undo?.(); setToast(null); }}><Text style={{ color: t.bg, fontWeight: '800', textDecorationLine: 'underline' }}>Undo</Text></Pressable> : null}
        </View>
      ) : null}
      {editor ? <TaskEditor task={editor.task} isNew={editor.isNew} onClose={() => setEditor(null)} onSave={(x, isNew) => { saveTask(x, isNew); setEditor(null); }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 28, fontWeight: '800', marginBottom: 10 },
  quick: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  input: { flex: 1, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15 },
  add: { width: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24 },
  toast: { position: 'absolute', left: 16, right: 16, bottom: 16, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
