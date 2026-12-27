import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';

interface Props<T extends string> { items: { key: T; label: string }[]; value: T; onChange: (k: T) => void; disabled?: boolean }

export default function Segmented<T extends string>({ items, value, onChange, disabled }: Props<T>) {
  const t = useTheme();
  return (
    <View style={[styles.wrap, { backgroundColor: t.card, borderColor: t.border, opacity: disabled ? 0.5 : 1 }]}>
      {items.map((i) => {
        const on = i.key === value;
        return (
          <Pressable key={i.key} disabled={disabled} onPress={() => onChange(i.key)} accessibilityRole="button" accessibilityState={{ selected: on }}
            style={[styles.item, on && { backgroundColor: t.primarySoft }]}>
            <Text style={{ color: on ? t.primary : t.muted, fontWeight: on ? '700' : '500', fontSize: 14 }}>{i.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', borderWidth: 1, borderRadius: 16, padding: 4, alignSelf: 'stretch' },
  item: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 12 },
});
