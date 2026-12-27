import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { R, useTheme } from '../theme';

export default function Tile({ value, label }: { value: string; label: string }) {
  const t = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: t.card, borderColor: t.border }]}>
      <Text style={{ color: t.text, fontSize: 22, fontWeight: '700', letterSpacing: -0.3 }}>{value}</Text>
      <Text style={{ color: t.muted, fontSize: 12, marginTop: 4 }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({ tile: { flex: 1, borderWidth: 1, borderRadius: R.card - 2, padding: 14 } });
