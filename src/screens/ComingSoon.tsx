import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';

export default function ComingSoon({ title, step }: { title: string; step: string }) {
  const t = useTheme();
  return (
    <View style={[styles.c, { backgroundColor: t.bg }]}>
      <Text style={[styles.h, { color: t.text }]}>{title}</Text>
      <Text style={{ color: t.muted }}>Arrives in {step}</Text>
    </View>
  );
}

const styles = StyleSheet.create({ c: { flex: 1, alignItems: 'center', justifyContent: 'center' }, h: { fontSize: 22, fontWeight: '700', marginBottom: 4 } });
