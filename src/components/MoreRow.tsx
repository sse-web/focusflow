import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useT } from '../i18n';
import { byId } from '../plugins/registry';
import type { PluginId } from '../plugins/engine';
import { useSettings } from '../settings';
import { R, useTheme } from '../theme';
import { useUi, type Page } from '../ui';
import PluginIcon from './PluginIcon';

/** Classic full-width row in Main UI, or 2-column Bento tile when Beta UI is enabled. */
export default function MoreRow({ id }: { id: PluginId }) {
  const t = useTheme();
  const tr = useT();
  const betaUi = useSettings((s) => s.betaUi);
  const ext = byId(id);
  if (!ext) return null;
  const label = ext.openLabel ? tr(ext.openLabel) : ext.name;
  const onPress = () => (ext.onOpen ? ext.onOpen() : useUi.getState().openPage(id as Page));

  if (!betaUi) {
    return (
      <Pressable onPress={onPress} accessibilityRole="button"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1, borderRadius: R.card, padding: 14, marginBottom: 10, backgroundColor: t.card, borderColor: t.border }}>
        <PluginIcon id={id} />
        <Text style={{ color: t.text, flex: 1, fontSize: 16, fontWeight: '700' }}>{label}</Text>
        <Ionicons name="chevron-forward" size={18} color={t.muted} />
      </Pressable>
    );
  }

  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[styles.tile, { backgroundColor: t.card, borderColor: t.border }]}>
      <View style={styles.top}>
        <PluginIcon id={id} size={40} />
        <Ionicons name="arrow-up-outline" size={16} color={t.muted} style={{ transform: [{ rotate: '45deg' }] }} />
      </View>
      <Text numberOfLines={1} style={{ color: t.text, fontSize: 14.5, fontWeight: '700', marginTop: 12 }}>{label}</Text>
      <Text numberOfLines={1} style={{ color: t.muted, fontSize: 11.5, marginTop: 2 }}>{ext.category.toUpperCase()}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { width: '48.2%', borderWidth: 1, borderRadius: 22, padding: 14 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
