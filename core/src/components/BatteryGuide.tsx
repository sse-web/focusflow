import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useT } from '../i18n';
import { R, useTheme } from '../theme';
import FullSheet from './FullSheet';

const GUIDES: { brand: string; steps: string[] }[] = [
  { brand: 'Oppo, Realme, OnePlus', steps: ['Settings > Battery > App battery management (or More battery settings).', 'Open FocusFlow and turn on Allow background activity and Allow auto-launch.', 'In Recent apps, lock FocusFlow (tap the lock icon on its card).'] },
  { brand: 'Vivo, iQOO', steps: ['Settings > Battery > Background power consumption management.', 'Open FocusFlow and choose Allow high background power consumption.', 'Settings > Apps > Autostart: turn FocusFlow on.'] },
  { brand: 'Xiaomi, Redmi, Poco', steps: ['Settings > Apps > Manage apps > FocusFlow > Autostart: turn on.', 'In the same page, open Battery saver and choose No restrictions.', 'In Recent apps, lock FocusFlow.'] },
  { brand: 'Samsung', steps: ['Settings > Battery > Background usage limits.', 'Add FocusFlow to Never sleeping apps and remove it from Sleeping apps.'] },
  { brand: 'Other phones', steps: ['Settings > Apps > FocusFlow > Battery.', 'Choose Unrestricted (sometimes called Don\'t optimise).'] },
];

export default function BatteryGuide({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const tr = useT();
  const open = async () => {
    try { await Linking.sendIntent('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS'); }
    catch { try { await Linking.openSettings(); } catch { /* nothing else to try */ } }
  };
  return (
    <FullSheet title={tr('bat.title')} onClose={onClose}>
      <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22 }}>{tr('bat.intro')}</Text>
      <Pressable onPress={open} accessibilityRole="button" style={[styles.cta, { backgroundColor: t.primary }]}>
        <Ionicons name="battery-charging-outline" size={20} color={t.onPrimary} />
        <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>{tr('bat.open')}</Text>
      </Pressable>
      {GUIDES.map((g) => (
        <View key={g.brand} style={[styles.card, { backgroundColor: t.card, borderColor: t.border }]}>
          <Text style={{ color: t.text, fontWeight: '700', fontSize: 16, marginBottom: 8 }}>{g.brand}</Text>
          {g.steps.map((s, i) => (
            <View key={i} style={styles.step}>
              <View style={[styles.num, { backgroundColor: t.primarySoft }]}><Text style={{ color: t.primary, fontWeight: '700', fontSize: 12 }}>{i + 1}</Text></View>
              <Text style={{ color: t.text, flex: 1, lineHeight: 21 }}>{s}</Text>
            </View>
          ))}
        </View>
      ))}
      <Text style={{ color: t.muted, fontSize: 12.5, marginTop: 14 }}>{tr('bat.note')}</Text>
    </FullSheet>
  );
}

const styles = StyleSheet.create({
  cta: { marginTop: 16, height: 52, borderRadius: R.button - 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  card: { borderWidth: 1, borderRadius: R.card, padding: 16, marginTop: 14 },
  step: { flexDirection: 'row', gap: 10, marginTop: 8, alignItems: 'flex-start' },
  num: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
});
