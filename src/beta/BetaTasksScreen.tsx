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
  if (f === 'today') return ['🌤', 'Nothing due today', 'Capture a task above to structure your day.'];
  if (f === 'upcoming') return ['🗓', 'Nothing upcoming', 'Plan ahead with a future due date.'];
  if (f === 'completed') return ['🌱', 'No completed tasks yet', 'Finished tasks will appear here.'];
  return ['✨', 'Your list is empty', 'Type a title above and tap enter.'];
}

/** FocusFlow 4.0 Beta UI — Bento Task Workspace with live counters and quick-capture bar. */
export default function BetaTasksScreen() {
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
  const remaining = tasks.filter((x) => !x.isCompleted).length;

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(id);
  }, [toast]);

  const submit = () => { if (quick.trim()) { quickAdd(quick); setQuick(''); } };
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
      <View style={styles.topRow}>
        <Text style={[styles.title, { color: t.text }]}>Tasks</Text>
        <Pressable onPress={create} accessibilityRole="button" style={[styles.newPill, { backgroundColor: t.primary }]}>
          <Ionicons name="add" size={18} color={t.onPrimary} />
          <Text style={{ color: t.onPrimary, fontWeight: '800', fontSize: 13 }}>New Task</Text>
        </Pressable>
      </View>

      {/* Live Counter Bento Strip */}
      <View style={styles.statsRow}>
        <View style={[styles.statPill, { backgroundColor: t.card, borderColor: t.border }]}>
          <Text style={{ color: t.primary, fontSize: 18, fontWeight: '800' }}>{remaining}</Text>
          <Text style={{ color: t.muted, fontSize: 12, fontWeight: '600' }}>Open</Text>
        </View>
        <View style={[styles.statPill, { backgroundColor: t.card, borderColor: t.border }]}>
          <Text style={{ color: t.ok, fontSize: 18, fontWeight: '800' }}>{doneToday}</Text>
          <Text style={{ color: t.muted, fontSize: 12, fontWeight: '600' }}>Done today</Text>
        </View>
      </View>

      <PluginSlot name="tasks.header" />

      {/* Elevated Quick Capture Pill */}
      <View style={[styles.captureBox, { backgroundColor: t.card, borderColor: t.border }]}>
        <Ionicons name="sparkles-outline" size={18} color={t.primary} />
        <TextInput
          value={quick} onChangeText={setQuick} onSubmitEditing={submit} returnKeyType="done" blurOnSubmit={false}
          placeholder="Quick capture a task…" placeholderTextColor={t.muted} maxLength={120}
          style={{ flex: 1, color: t.text, fontSize: 14.5, paddingVertical: 11 }}
        />
        {quick.trim().length > 0 ? (
          <Pressable onPress={submit} style={[styles.sendBtn, { backgroundColor: t.primary }]}>
            <Ionicons name="arrow-up" size={16} color={t.onPrimary} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginBottom: 4 }}>
        {FILTERS.map(([k, l]) => <Chip key={k} label={l} selected={filter === k} onPress={() => setFilter(k)} />)}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginBottom: 10 }}>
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
        contentContainerStyle={{ padding: 18, paddingBottom: 112 + insets.bottom }}
        ListHeaderComponent={header}
        ListFooterComponent={<PluginSlot name="tasks.footer" />}
        ListEmptyComponent={
          <View style={[styles.empty, { backgroundColor: t.card, borderColor: t.border }]}>
            <Text style={{ fontSize: 38 }}>{icon}</Text>
            <Text style={{ color: t.text, fontSize: 17, fontWeight: '800', marginTop: 8 }}>{head}</Text>
            <Text style={{ color: t.muted, marginTop: 4, textAlign: 'center', fontSize: 13.5 }}>{body}</Text>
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
        <View style={[styles.toast, { backgroundColor: t.text, bottom: 92 + insets.bottom }]}>
          <Text style={{ color: t.bg, flex: 1, fontWeight: '600' }}>{toast.msg}</Text>
          {toast.undo ? (
            <Pressable onPress={() => { toast.undo?.(); setToast(null); }}>
              <Text style={{ color: t.bg, fontWeight: '800', textDecorationLine: 'underline' }}>Undo</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {editor ? <TaskEditor task={editor.task} isNew={editor.isNew} onClose={() => setEditor(null)} onSave={(x, isNew) => { saveTask(x, isNew); setEditor(null); }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { fontSize: 28, fontWeight: '800', letterSpacing: -0.6 },
  newPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999 },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  statPill: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 11 },
  captureBox: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 20, paddingHorizontal: 14, marginBottom: 12 },
  sendBtn: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  empty: { borderWidth: 1, borderRadius: 24, alignItems: 'center', paddingVertical: 40, paddingHorizontal: 24, marginTop: 8 },
  toast: { position: 'absolute', left: 18, right: 18, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
