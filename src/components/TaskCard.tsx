import PluginSlot from './PluginSlot';
import React, { useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Task } from '../types';
import { useStore } from '../store';
import { priorityColor, useTheme } from '../theme';
import { fmtDate } from '../util/date';
import { useSettings } from '../settings';
import TaskStudySheet from './TaskStudySheet';

interface Props {
  task: Task;
  today: string;
  expanded: boolean;
  mini?: boolean;
  onExpand?: () => void;
  onFocus: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onMove?: (dir: -1 | 1) => void;
}

export default function TaskCard({ task, today, expanded, mini, onExpand, onFocus, onEdit, onDelete, onMove }: Props) {
  const t = useTheme();
  const toggleDone = useStore((s) => s.toggleDone);
  const toggleSub = useStore((s) => s.toggleSub);
  const tag = useStore((s) => s.tags.find((x) => x.name === task.subjectTag));
  const fade = useRef(new Animated.Value(1)).current;
  const [study, setStudy] = useState(false);
  const cards = useSettings((x) => x.modules.cards);
  const cardCount = task.cards?.length ?? 0;
  const color = tag?.color ?? '#6B7280';

  const done = task.subtasks.filter((s) => s.isCompleted).length;
  const overdue = !task.isCompleted && !!task.dueDate && task.dueDate < today;
  const pct = task.estimatedMinutes ? Math.min(100, (task.loggedMinutes / task.estimatedMinutes) * 100) : 0;
  const effort: string[] = [];
  if (task.estimatedMinutes) effort.push(`⏱ ${task.loggedMinutes}m / ${task.estimatedMinutes}m`);
  else if (task.loggedMinutes) effort.push(`⏱ ${task.loggedMinutes}m`);
  if (task.estimatedPomodoros) effort.push(`🍅 ${task.completedPomodoros}/${task.estimatedPomodoros}`);
  else if (task.completedPomodoros) effort.push(`🍅 ${task.completedPomodoros}`);

  const check = () => {
    if (task.isCompleted) return toggleDone(task.id);
    Animated.timing(fade, { toValue: 0.3, duration: 220, useNativeDriver: true }).start(() => {
      toggleDone(task.id);
      fade.setValue(1);
    });
  };

  return (
    <Animated.View
      style={[styles.card, {
        backgroundColor: t.card, borderColor: t.border, borderLeftColor: priorityColor(task.priority, t),
        opacity: task.isCompleted ? 0.65 : fade,
      }]}
    >
      <View style={styles.row}>
        <Pressable
          onPress={check} hitSlop={8} accessibilityRole="checkbox" accessibilityState={{ checked: task.isCompleted }}
          style={[styles.check, { borderColor: task.isCompleted ? t.ok : t.muted, backgroundColor: task.isCompleted ? t.ok : 'transparent' }]}
        >
          {task.isCompleted ? <Ionicons name="checkmark" size={16} color="#fff" /> : null}
        </Pressable>

        <Pressable style={styles.body} onPress={onExpand} disabled={mini}>
          <Text style={[styles.title, { color: t.muted }, !task.isCompleted && { color: t.text }, task.isCompleted && styles.struck]}>{task.title}</Text>
          <View style={styles.meta}>
            <View style={[styles.badge, { backgroundColor: color + '2E' }]}>
              <Text style={{ color, fontWeight: '700', fontSize: 12 }}>{task.subjectTag}</Text>
            </View>
            {overdue ? <Text style={[styles.m, { color: t.danger, fontWeight: '700' }]}>Overdue · {fmtDate(task.dueDate!)}</Text>
              : task.dueDate && !task.isCompleted ? <Text style={[styles.m, { color: t.muted }]}>{task.dueDate === today ? 'Today' : fmtDate(task.dueDate)}</Text> : null}
            {task.subtasks.length ? <Text style={[styles.m, { color: t.muted }]}>☑ {done}/{task.subtasks.length}</Text> : null}
            {cardCount ? <Text style={[styles.m, { color: t.muted }]}>🗂 {cardCount}</Text> : null}
            {effort.map((e) => <Text key={e} style={[styles.m, { color: t.muted }]}>{e}</Text>)}
          </View>
        </Pressable>

        {!task.isCompleted ? (
          <Pressable onPress={onFocus} accessibilityLabel="Focus on task" style={[styles.play, { backgroundColor: t.primary }]}>
            <Ionicons name="play" size={18} color={t.onPrimary} />
          </Pressable>
        ) : null}
        {!mini ? (
          <Pressable onPress={onExpand} hitSlop={8} accessibilityLabel="Details" style={{ padding: 6 }}>
            <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={t.muted} />
          </Pressable>
        ) : null}
      </View>

      {pct > 0 ? (
        <View style={[styles.bar, { backgroundColor: t.border }]}>
          <View style={{ width: `${pct}%`, height: '100%', backgroundColor: t.primary, borderRadius: 3 }} />
        </View>
      ) : null}

      {expanded && !mini ? (
        <View style={styles.more}>
          {task.notes ? <Text style={{ color: t.muted, marginBottom: 6 }}>{task.notes}</Text> : null}
          {task.subtasks.map((s) => (
            <Pressable key={s.id} onPress={() => toggleSub(task.id, s.id)} style={styles.sub}>
              <View style={[styles.subCheck, { borderColor: s.isCompleted ? t.ok : t.muted, backgroundColor: s.isCompleted ? t.ok : 'transparent' }]}>
                {s.isCompleted ? <Ionicons name="checkmark" size={12} color="#fff" /> : null}
              </View>
              <Text style={{ color: s.isCompleted ? t.muted : t.text, textDecorationLine: s.isCompleted ? 'line-through' : 'none', flex: 1 }}>{s.title}</Text>
            </Pressable>
          ))}
          <View style={styles.actions}>
            {cards ? <Pressable onPress={() => setStudy(true)} style={[styles.act, { borderColor: t.primary }]}><Text style={{ color: t.primary, fontWeight: '600' }}>Notes & cards</Text></Pressable> : null}
            <PluginSlot name="task.actions" ctx={{ task }} />
            <Pressable onPress={onEdit} style={[styles.act, { borderColor: t.border }]}><Text style={{ color: t.text }}>✎ Edit</Text></Pressable>
            <Pressable onPress={onDelete} style={[styles.act, { borderColor: t.border }]}><Text style={{ color: t.danger }}>🗑 Delete</Text></Pressable>
            {!task.isCompleted ? (
              <>
                <Pressable onPress={() => onMove?.(-1)} accessibilityLabel="Move up" style={[styles.act, { borderColor: t.border }]}><Ionicons name="arrow-up" size={16} color={t.text} /></Pressable>
                <Pressable onPress={() => onMove?.(1)} accessibilityLabel="Move down" style={[styles.act, { borderColor: t.border }]}><Ionicons name="arrow-down" size={16} color={t.text} /></Pressable>
              </>
            ) : null}
          </View>
        </View>
      ) : null}
      {study ? <TaskStudySheet taskId={task.id} onClose={() => setStudy(false)} /> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderLeftWidth: 4, borderRadius: 20, marginBottom: 10, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'flex-start', padding: 12, gap: 10 },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  body: { flex: 1 },
  title: { fontSize: 15, fontWeight: '600' },
  struck: { textDecorationLine: 'line-through' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 5 },
  badge: { paddingHorizontal: 9, paddingVertical: 1, borderRadius: 99 },
  m: { fontSize: 12.5 },
  play: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  bar: { height: 5, borderRadius: 3, marginHorizontal: 12, marginBottom: 10, overflow: 'hidden' },
  more: { paddingHorizontal: 12, paddingBottom: 12, paddingLeft: 46 },
  sub: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 5 },
  subCheck: { width: 19, height: 19, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  act: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 9, borderWidth: 1, flexDirection: 'row', alignItems: 'center' },
});
