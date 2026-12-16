import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { R, useTheme } from '../theme';

/** A small box asking for a name, used to create a Shield profile. */
export default function NamePrompt({ title, onSave, onClose }: { title: string; onSave: (name: string) => void; onClose: () => void }) {
  const t = useTheme();
  const [name, setName] = useState('');
  const ok = name.trim().length > 0;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <View style={[styles.box, { backgroundColor: t.bg, borderColor: t.border }]}>
          <Text style={{ color: t.text, fontSize: 20, fontWeight: '700', marginBottom: 12 }}>{title}</Text>
          <TextInput value={name} onChangeText={setName} maxLength={20} autoFocus placeholder="Name" placeholderTextColor={t.muted}
            style={[styles.input, { backgroundColor: t.card, borderColor: t.border, color: t.text }]} />
          <Pressable disabled={!ok} onPress={() => onSave(name)} accessibilityRole="button" style={[styles.save, { backgroundColor: t.primary, opacity: ok ? 1 : 0.5 }]}>
            <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>Create</Text>
          </Pressable>
          <Pressable onPress={onClose} style={{ alignItems: 'center', paddingVertical: 14 }}><Text style={{ color: t.muted, fontWeight: '600' }}>Cancel</Text></Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 24 },
  box: { borderWidth: 1, borderRadius: R.hero, padding: 20 },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  save: { height: 52, borderRadius: R.button - 2, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
});
