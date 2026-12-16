import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';

interface Props { label: string; selected?: boolean; dot?: string; disabled?: boolean; onPress: () => void; onLongPress?: () => void }

export default function Chip({ label, selected, dot, disabled, onPress, onLongPress }: Props) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      style={[styles.chip, { backgroundColor: selected ? t.primarySoft : 'transparent', borderColor: selected ? t.primary : t.border, opacity: disabled ? 0.45 : 1 }]}
    >
      {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
      <Text style={{ color: selected ? t.primary : t.muted, fontWeight: selected ? '700' : '500', fontSize: 13.5 }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 99, borderWidth: 1, marginRight: 8, marginBottom: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
});
