import AppIcon from './AppIcon';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { FocusGuard, InstalledApp } from '../../modules/focus-guard';
import { useT } from '../i18n';
import { useTheme } from '../theme';

interface Props { title: string; hint: string; selected: string[]; onChange: (next: string[]) => void; onClose: () => void }

/** A full screen list of installed apps. Each app has its own switch, and a change takes effect straight away. */
export default function AppsSheet({ title, hint, selected, onChange, onClose }: Props) {
  const t = useTheme();
  const tr = useT();
  const insets = useSafeAreaInsets();
  const [apps, setApps] = useState<InstalledApp[] | null>(null);
  const [q, setQ] = useState('');
  const openedWith = useRef(new Set(selected)).current; // apps that were on when the screen opened are listed first, so rows don't jump while you toggle

  useEffect(() => { FocusGuard.listApps().then(setApps).catch(() => setApps([])); }, []);

  const on = new Set(selected);
  const list = useMemo(() => (apps ?? [])
    .filter((a) => a.label.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => Number(openedWith.has(b.packageName)) - Number(openedWith.has(a.packageName)) || a.label.localeCompare(b.label)), [apps, q]);
  const set = (pkg: string, value: boolean) => onChange(value ? [...new Set([...selected, pkg])] : selected.filter((x) => x !== pkg));

  return (
    <Modal visible animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
        <View style={styles.head}>
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Back" style={[styles.back, { backgroundColor: t.card, borderColor: t.border }]}>
            <Ionicons name="chevron-back" size={20} color={t.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.text, fontSize: 21, fontWeight: '700', letterSpacing: -0.3 }}>{title}</Text>
            <Text style={{ color: t.muted, fontSize: 12.5 }}>{tr('apps.selected').replace('{n}', String(selected.length))}</Text>
          </View>
        </View>
        <Text style={{ color: t.muted, fontSize: 13.5, paddingHorizontal: 20, marginBottom: 10 }}>{hint}</Text>
        <TextInput value={q} onChangeText={setQ} placeholder={tr('apps.search')} placeholderTextColor={t.muted} autoCorrect={false}
          style={[styles.input, { backgroundColor: t.card, borderColor: t.border, color: t.text }]} />
        {apps === null ? <ActivityIndicator color={t.primary} style={{ marginTop: 40 }} /> : (
          <FlatList
            data={list}
            keyExtractor={(a) => a.packageName}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}
            ListEmptyComponent={<Text style={{ color: t.muted, textAlign: 'center', marginTop: 30 }}>{tr('apps.none')}</Text>}
            renderItem={({ item }) => (
              <View style={[styles.row, { borderColor: t.border }]}>
                <View style={{ marginRight: 12 }}><AppIcon pkg={item.packageName} /></View>
                <Text style={{ color: t.text, flex: 1, fontSize: 16 }} numberOfLines={1}>{item.label}</Text>
                <Switch value={on.has(item.packageName)} onValueChange={(v) => set(item.packageName, v)} trackColor={{ true: t.primary }} accessibilityLabel={item.label} />
              </View>
            )}
          />
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 14 },
  back: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  input: { marginHorizontal: 20, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15.5, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
});
