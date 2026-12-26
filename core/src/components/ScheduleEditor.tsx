import React, { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import type { Schedule } from '../shield';
import { uid } from '../store';
import { useTheme } from '../theme';
import Chip from './Chip';

export const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
export const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const dayLabel = (d: number[]) => {
  const s = [...d].sort().join('');
  return s === '1234567' ? 'Every day' : s === '12345' ? 'Weekdays' : s === '67' ? 'Weekends' : [...d].sort().map((x) => DAYS[x - 1]).join(' ');
};

interface Props { initial: Schedule | null; onSave: (s: Schedule) => void; onClose: () => void }

export default function ScheduleEditor({ initial, onSave, onClose }: Props) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState(initial?.name ?? 'Work hours');
  const [days, setDays] = useState<number[]>(initial?.days ?? [1, 2, 3, 4, 5]);
  const [start, setStart] = useState(initial?.startMin ?? 540);
  const [end, setEnd] = useState(initial?.endMin ?? 1020);

  const pick = (cur: number, set: (m: number) => void) =>
    DateTimePickerAndroid.open({
      value: new Date(2000, 0, 1, Math.floor(cur / 60), cur % 60), mode: 'time', is24Hour: true,
      onChange: (e, d) => { if (e.type === 'set' && d) set(d.getHours() * 60 + d.getMinutes()); },
    });

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <View style={[styles.sheet, { backgroundColor: t.bg, paddingBottom: 24 + insets.bottom }]}>
          <Text style={{ color: t.text, fontSize: 20, fontWeight: '700', marginBottom: 10 }}>{initial ? 'Edit schedule' : 'New schedule'}</Text>
          <TextInput value={name} onChangeText={setName} maxLength={30} placeholder="Name" placeholderTextColor={t.muted}
            style={[styles.input, { backgroundColor: t.card, borderColor: t.border, color: t.text }]} />
          <View style={styles.wrap}>
            {DAYS.map((n, i) => {
              const d = i + 1;
              return <Chip key={n} label={n} selected={days.includes(d)} onPress={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])} />;
            })}
          </View>
          <View style={styles.wrap}>
            <Pressable onPress={() => pick(start, setStart)} style={[styles.time, { borderColor: t.border, backgroundColor: t.card }]}><Text style={{ color: t.text }}>From {hm(start)}</Text></Pressable>
            <Pressable onPress={() => pick(end, setEnd)} style={[styles.time, { borderColor: t.border, backgroundColor: t.card }]}><Text style={{ color: t.text }}>To {hm(end)}</Text></Pressable>
          </View>
          <View style={styles.foot}>
            <Pressable onPress={onClose} style={[styles.btn, { borderWidth: 1, borderColor: t.border }]}><Text style={{ color: t.text }}>Cancel</Text></Pressable>
            <Pressable
              disabled={days.length === 0}
              onPress={() => onSave({ id: initial?.id ?? uid(), name: name.trim() || 'Schedule', days, startMin: start, endMin: end, enabled: initial?.enabled ?? true })}
              style={[styles.btn, { backgroundColor: t.primary, opacity: days.length ? 1 : 0.4 }]}
            ><Text style={{ color: t.onPrimary, fontWeight: '700' }}>Save</Text></Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, paddingBottom: 24 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 10 },
  time: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 11, marginRight: 10 },
  foot: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, paddingTop: 6 },
  btn: { paddingHorizontal: 18, paddingVertical: 11, borderRadius: 10 },
});
