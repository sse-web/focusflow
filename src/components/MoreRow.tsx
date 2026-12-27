import React from 'react';
import { Pressable, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useT } from '../i18n';
import { byId } from '../plugins/registry';
import type { PluginId } from '../plugins/engine';
import { R, useTheme } from '../theme';
import { useUi, type Page } from '../ui';
import PluginIcon from './PluginIcon';

export default function MoreRow({ id }: { id: PluginId }) {
  const t = useTheme();
  const tr = useT();
  const ext = byId(id);
  if (!ext) return null;
  return (
    <Pressable onPress={() => (ext.onOpen ? ext.onOpen() : useUi.getState().openPage(id as Page))} accessibilityRole="button"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1, borderRadius: R.card, padding: 14, marginBottom: 10, backgroundColor: t.card, borderColor: t.border }}>
      <PluginIcon id={id} />
      <Text style={{ color: t.text, flex: 1, fontSize: 16, fontWeight: '700' }}>{ext.openLabel ? tr(ext.openLabel) : ext.name}</Text>
      <Ionicons name="chevron-forward" size={18} color={t.muted} />
    </Pressable>
  );
}
