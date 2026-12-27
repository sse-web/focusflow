import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useT } from '../i18n';
import { useSettings } from '../settings';
import { R, useTheme } from '../theme';

export default function PresetEditor({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const tr = useT();
  const add = useSettings((s) => s.addPreset);
  const [f, setF] = useState(40);
  const [b, setB] = useState(10);

  const Stepper = ({ label, value, set, step, min, max }: { label: string; value: number; set: (n: number) => void; step: number; min: number; max: number }) => (
    <View style={styles.row}>
      <Text style={{ color: t.text, fontSize: 16, fontWeight: '600', flex: 1 }}>{label}</Text>
      <Pressable onPress={() => set(Math.max(min, value - step))} accessibilityLabel={`${label} minus`} style={[styles.btn, { borderColor: t.border, backgroundColor: t.card }]}>
        <Ionicons name="remove" size={20} color={t.text} />
      </Pressable>
      <Text style={{ color: t.text, fontSize: 18, fontWeight: '700', width: 84, textAlign: 'center' }}>{value} {tr('preset.min')}</Text>
      <Pressable onPress={() => set(Math.min(max, value + step))} accessibilityLabel={`${label} plus`} style={[styles.btn, { borderColor: t.border, backgroundColor: t.card }]}>
        <Ionicons name="add" size={20} color={t.text} />
      </Pressable>
    </View>
  );

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <View style={[styles.box, { backgroundColor: t.bg, borderColor: t.border }]}>
          <Text style={{ color: t.text, fontSize: 20, fontWeight: '700', marginBottom: 16 }}>{tr('preset.title')}</Text>
          <Stepper label={tr('preset.focus')} value={f} set={setF} step={5} min={5} max={180} />
          <Stepper label={tr('preset.break')} value={b} set={setB} step={1} min={1} max={60} />
          <Pressable onPress={() => { add({ f, b }); onClose(); }} accessibilityRole="button" style={[styles.save, { backgroundColor: t.primary }]}>
            <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>{tr('preset.save')} ({f}/{b})</Text>
          </Pressable>
          <Pressable onPress={onClose} style={{ alignItems: 'center', paddingVertical: 14 }}><Text style={{ color: t.muted, fontWeight: '600' }}>{tr('preset.cancel')}</Text></Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 24 },
  box: { borderWidth: 1, borderRadius: R.hero, padding: 20 },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 8 },
  btn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  save: { height: 52, borderRadius: R.button - 2, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
});
