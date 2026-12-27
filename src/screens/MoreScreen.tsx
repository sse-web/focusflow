import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PluginIcon from '../components/PluginIcon';
import SettingsSheet from '../components/SettingsSheet';
import { useT } from '../i18n';
import { FocusGuard } from '../../modules/focus-guard';
import { builtinOn, type BuiltinId } from '../plugins/actions';
import { PLUGINS } from '../plugins/registry';
import { useSettings } from '../settings';
import { useShield } from '../shield';
import { useStudy } from '../study';
import { R, useTheme } from '../theme';
import { useUi } from '../ui';
import AnalyticsScreen from './AnalyticsScreen';

/** Analytics, Plugins, the pages of whichever plugins are on, and Settings. */
export default function MoreScreen() {
  const t = useTheme();
  const tr = useT();
  const insets = useSafeAreaInsets();
  const openPage = useUi((s) => s.openPage);
  const chosen = useSettings((x) => x.builtins);
  const timers = useShield((x) => x.appTimers.length > 0);
  const wallpaper = useStudy((x) => !!x.wallpaper);
  const pages = PLUGINS.filter((p) => p.kind === 'app' && builtinOn(p.id as BuiltinId, chosen, { timers, wallpaper }));
  const [open, setOpen] = useState<'analytics' | 'settings' | null>(null);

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
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 8, paddingBottom: 40 }}>
      <Text style={[styles.h, { color: t.text }]}>{tr('tab.more')}</Text>
      {row('analytics', symbol('stats-chart'), tr('tab.analytics'), () => setOpen('analytics'))}
      {row('plugins', symbol('extension-puzzle'), tr('hub.title'), () => openPage('plugins'))}
      {pages.map((p) => (p.id === 'widget'
        ? row(p.id, <PluginIcon id={p.id} />, tr('hub.widgetAdd'), () => { if (!FocusGuard.pinWidget()) openPage('plugins'); })
        : row(p.id, <PluginIcon id={p.id} />, p.name, () => openPage(p.id as BuiltinId))))}
      {row('settings', symbol('settings'), tr('set.title'), () => setOpen('settings'))}

      {open === 'analytics' ? (
        <Modal visible animationType="slide" statusBarTranslucent onRequestClose={() => setOpen(null)}>
          <AnalyticsScreen onBack={() => setOpen(null)} />
        </Modal>
      ) : null}
      {open === 'settings' ? <SettingsSheet onClose={() => setOpen(null)} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  h: { fontSize: 28, fontWeight: '800', marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1, borderRadius: R.card, padding: 14, marginBottom: 10 },
  symbol: { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
