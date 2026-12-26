import AppIcon from './AppIcon';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FocusGuard, InstalledApp } from '../../modules/focus-guard';
import { useTheme } from '../theme';

interface Props { title: string; initial: string[]; onDone: (selected: string[]) => void; onClose: () => void }

export default function AppPicker({ title, initial, onDone, onClose }: Props) {
  const t = useTheme();
  const [apps, setApps] = useState<InstalledApp[] | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set(initial));
  const [q, setQ] = useState('');

  useEffect(() => { FocusGuard.listApps().then(setApps).catch(() => setApps([])); }, []);

  const toggle = (p: string) => setSel((s) => { const n = new Set(s); if (n.has(p)) n.delete(p); else n.add(p); return n; });
  const list = (apps ?? []).filter((a) => a.label.toLowerCase().includes(q.toLowerCase()));

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <View style={[styles.sheet, { backgroundColor: t.bg }]}>
          <Text style={{ color: t.text, fontSize: 18, fontWeight: '700', marginBottom: 8 }}>{title}</Text>
          <TextInput value={q} onChangeText={setQ} placeholder="Search apps" placeholderTextColor={t.muted}
            style={[styles.input, { backgroundColor: t.card, borderColor: t.border, color: t.text }]} />
          {apps === null ? <ActivityIndicator color={t.primary} style={{ marginVertical: 30 }} /> : (
            <FlatList
              data={list}
              keyExtractor={(a) => a.packageName}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={<Text style={{ color: t.muted, textAlign: 'center', marginTop: 24 }}>No apps found</Text>}
              renderItem={({ item }) => (
                <Pressable onPress={() => toggle(item.packageName)} style={[styles.row, { borderColor: t.border }]}>
                  <Ionicons name={sel.has(item.packageName) ? 'checkbox' : 'square-outline'} size={22} color={sel.has(item.packageName) ? t.primary : t.muted} />
                  <AppIcon pkg={item.packageName} />
                  <Text style={{ color: t.text, flex: 1 }} numberOfLines={1}>{item.label}</Text>
                </Pressable>
              )}
            />
          )}
          <View style={styles.foot}>
            <Pressable onPress={onClose} style={[styles.btn, { borderWidth: 1, borderColor: t.border }]}><Text style={{ color: t.text }}>Cancel</Text></Pressable>
            <Pressable onPress={() => onDone([...sel])} style={[styles.btn, { backgroundColor: t.primary }]}><Text style={{ color: t.onPrimary, fontWeight: '700' }}>Save</Text></Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: { height: '85%', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth },
  foot: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, paddingTop: 10 },
  btn: { paddingHorizontal: 18, paddingVertical: 11, borderRadius: 10 },
});
