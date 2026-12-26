import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { fmtMin } from '../report';
import { useStore } from '../store';
import { useStudy } from '../study';
import { useTheme } from '../theme';
import FullSheet from './FullSheet';

/** One weekly focus goal per subject, in 30 minute steps. Zero means no goal. */
export default function GoalsSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const tags = useStore((s) => s.tags);
  const goals = useStudy((s) => s.goals);
  const setGoal = useStudy((s) => s.setGoal);
  return (
    <FullSheet title="Weekly goals" onClose={onClose}>
      <Text style={{ color: t.muted, fontSize: 14.5, lineHeight: 21, marginBottom: 8 }}>Set how long you want to focus on each subject per week. Weeks run Monday to Sunday.</Text>
      {tags.map((x) => {
        const g = goals[x.name] ?? 0;
        const btn = (icon: 'add' | 'remove', delta: number, label: string) => (
          <Pressable onPress={() => setGoal(x.name, Math.max(0, g + delta))} accessibilityLabel={`${label} ${x.name}`} style={[styles.btn, { borderColor: t.border, backgroundColor: t.card }]}>
            <Ionicons name={icon} size={20} color={t.text} />
          </Pressable>
        );
        return (
          <View key={x.name} style={[styles.row, { borderBottomColor: t.border }]}>
            <View style={[styles.dot, { backgroundColor: x.color }]} />
            <Text style={{ color: t.text, flex: 1, fontSize: 16, fontWeight: '600' }}>{x.name}</Text>
            {btn('remove', -30, 'Less for')}
            <Text style={{ color: g ? t.text : t.muted, width: 72, textAlign: 'center', fontWeight: '700' }}>{g ? fmtMin(g) : 'None'}</Text>
            {btn('add', 30, 'More for')}
          </View>
        );
      })}
    </FullSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  dot: { width: 12, height: 12, borderRadius: 6, marginRight: 4 },
  btn: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
