import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { R, useTheme } from '../theme';

export function Button({ label, onPress, soft, disabled }: { label: string; onPress: () => void; soft?: boolean; disabled?: boolean }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" style={[s.btn, { backgroundColor: soft ? t.primarySoft : t.primary, opacity: disabled ? 0.5 : 1 }]}>
      <Text style={{ color: soft ? t.primary : t.onPrimary, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return <View style={[s.card, { backgroundColor: t.card, borderColor: t.border }]}>{children}</View>;
}

export function Input(props: React.ComponentProps<typeof TextInput>) {
  const t = useTheme();
  return <TextInput placeholderTextColor={t.muted} {...props} style={[s.input, { backgroundColor: t.card, borderColor: t.border, color: t.text }, props.style]} />;
}

export function AddRow({ placeholder, onAdd }: { placeholder: string; onAdd: (text: string) => void }) {
  const [text, setText] = useState('');
  const add = () => { if (text.trim()) { onAdd(text.trim().slice(0, 200)); setText(''); } };
  return (
    <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
      <Input value={text} onChangeText={setText} onSubmitEditing={add} placeholder={placeholder} style={{ flex: 1 }} />
      <Button label="Add" onPress={add} />
    </View>
  );
}

const s = StyleSheet.create({
  btn: { paddingHorizontal: 16, paddingVertical: 11, borderRadius: 14, alignItems: 'center' },
  card: { borderWidth: 1, borderRadius: R.card, padding: 14, marginTop: 10 },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
});
