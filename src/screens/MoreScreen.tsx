import PluginSlot from '../components/PluginSlot';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SettingsSheet from '../components/SettingsSheet';
import ProfileSheet from '../components/ProfileSheet';
import { useT } from '../i18n';
import { useSettings } from '../settings';
import { R, useTheme } from '../theme';
import { useUi } from '../ui';
import AnalyticsScreen from './AnalyticsScreen';

/** Analytics, Plugins, active plugin pages, and Settings. Supports Classic (main) and Bento (beta) UI. */
export default function MoreScreen() {
  const t = useTheme();
  const tr = useT();
  const betaUi = useSettings((s) => s.betaUi);
  const insets = useSafeAreaInsets();
  const openPage = useUi((s) => s.openPage);
  const [open, setOpen] = useState<'profile' | 'analytics' | 'settings' | null>(null);

  const row = (key: string, icon: React.ReactNode, title: string, onPress: () => void) => (
    <Pressable key={key} onPress={onPress} accessibilityRole="button" style={[styles.row, { backgroundColor: t.card, borderColor: t.border }]}>
      {icon}
      <Text style={{ color: t.text, flex: 1, fontSize: 16, fontWeight: '700' }}>{title}</Text>
      <Ionicons name="chevron-forward" size={18} color={t.muted} />
    </Pressable>
  );
  const symbol = (name: React.ComponentProps<typeof Ionicons>['name']) => (
    <View style={[styles.symbol, { backgroundColor: t.primarySoft }]}><Ionicons name={name} size={22} color={t.primary} /></View>
  );

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 8, paddingBottom: betaUi ? 112 + insets.bottom : 40 }}>
      {!betaUi ? (
        <>
          <Text style={[styles.h, { color: t.text }]}>{tr('tab.more')}</Text>
          <PluginSlot name="more.header" />
          {row('profile', symbol('person-circle'), 'My Profile', () => setOpen('profile'))}
          {row('analytics', symbol('stats-chart'), tr('tab.analytics'), () => setOpen('analytics'))}
          {row('plugins', symbol('extension-puzzle'), tr('hub.title'), () => openPage('plugins'))}
          <PluginSlot name="more.rows" />
          {row('settings', symbol('settings'), tr('set.title'), () => setOpen('settings'))}
          <PluginSlot name="more.footer" />
        </>
      ) : (
        <>
          <View style={styles.header}>
            <Text style={[styles.hBeta, { color: t.text }]}>{tr('tab.more')}</Text>
            <Pressable onPress={() => openPage('plugins')} accessibilityRole="button" style={[styles.extPill, { backgroundColor: t.primary }]}>
              <Ionicons name="extension-puzzle" size={16} color={t.onPrimary} />
              <Text style={{ color: t.onPrimary, fontSize: 13, fontWeight: '700' }}>{tr('hub.title')}</Text>
            </Pressable>
          </View>
          <PluginSlot name="more.header" />
          {row('profile', symbol('person-circle'), 'My Profile', () => setOpen('profile'))}
          <View style={styles.heroGrid}>
            <Pressable onPress={() => setOpen('analytics')} accessibilityRole="button" style={[styles.heroCard, { backgroundColor: t.card, borderColor: t.border }]}>
              <View style={[styles.symbolBeta, { backgroundColor: t.primarySoft }]}><Ionicons name="stats-chart" size={20} color={t.primary} /></View>
              <Text style={{ color: t.text, fontSize: 15.5, fontWeight: '800', marginTop: 12 }}>{tr('tab.analytics')}</Text>
              <Text style={{ color: t.muted, fontSize: 12, marginTop: 2 }}>Charts &amp; PNG card</Text>
            </Pressable>
            <Pressable onPress={() => setOpen('settings')} accessibilityRole="button" style={[styles.heroCard, { backgroundColor: t.card, borderColor: t.border }]}>
              <View style={[styles.symbolBeta, { backgroundColor: t.primarySoft }]}><Ionicons name="settings" size={20} color={t.primary} /></View>
              <Text style={{ color: t.text, fontSize: 15.5, fontWeight: '800', marginTop: 12 }}>{tr('set.title')}</Text>
              <Text style={{ color: t.muted, fontSize: 12, marginTop: 2 }}>Theme, sync &amp; info</Text>
            </Pressable>
          </View>
          <Text style={[styles.secLabel, { color: t.muted }]}>YOUR PLUGINS</Text>
          <PluginSlot name="more.rows" mode="grid" />
          <PluginSlot name="more.footer" />
        </>
      )}

      {open === 'analytics' ? (
        <Modal visible animationType="slide" statusBarTranslucent onRequestClose={() => setOpen(null)}>
          <AnalyticsScreen onBack={() => setOpen(null)} />
        </Modal>
      ) : null}
      {open === 'profile' ? <ProfileSheet onClose={() => setOpen(null)} /> : null}
      {open === 'settings' ? <SettingsSheet onClose={() => setOpen(null)} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  h: { fontSize: 28, fontWeight: '800', marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1, borderRadius: R.card, padding: 14, marginBottom: 10 },
  symbol: { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  hBeta: { fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  extPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: R.pill },
  heroGrid: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  heroCard: { flex: 1, borderWidth: 1, borderRadius: 22, padding: 16 },
  symbolBeta: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  secLabel: { fontSize: 11.5, fontWeight: '700', letterSpacing: 1, marginBottom: 4, marginTop: 4 },
});
