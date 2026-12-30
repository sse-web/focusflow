import React, { useEffect, useState } from 'react';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DAILY_CAP_HOURS, REST_HOURS, SLEEP_HOURS, fmtCountdown, msUntilMidnight, useDailyCap } from '../dailyCap';
import { R, useTheme } from '../theme';

/**
 * Non-dismissible full-screen lock shown once a device hits 14 hours of focus in one day.
 * Enforces healthy rest (8h sleep + 2h personal time) and automatically unlocks at local midnight.
 */
export default function DailyLockScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [msLeft, setMsLeft] = useState(() => msUntilMidnight());

  useEffect(() => {
    const id = setInterval(() => {
      const left = msUntilMidnight();
      setMsLeft(left);
      if (left <= 0) useDailyCap.getState().clearIfNewDay();
    }, 1000);
    // Prevent hardware Back from bypassing the wellness lock
    const back = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => { clearInterval(id); back.remove(); };
  }, []);

  const Pill = ({ icon, value, label, color }: { icon: React.ComponentProps<typeof Ionicons>['name']; value: string; label: string; color: string }) => (
    <View style={[styles.pill, { backgroundColor: t.card, borderColor: t.border }]}>
      <Ionicons name={icon} size={22} color={color} />
      <Text style={[styles.pillVal, { color: t.text }]}>{value}</Text>
      <Text style={[styles.pillLbl, { color: t.muted }]}>{label}</Text>
    </View>
  );

  return (
    <View style={[styles.wrap, { backgroundColor: t.bg, paddingTop: insets.top + 28, paddingBottom: insets.bottom + 28 }]}>
      <View style={[styles.iconRing, { backgroundColor: t.primarySoft, borderColor: t.primary }]}>
        <Ionicons name="moon" size={44} color={t.primary} />
      </View>

      <Text style={[styles.kicker, { color: t.primary }]}>DAILY WELLNESS LOCK</Text>
      <Text style={[styles.title, { color: t.text }]}>14-Hour Focus Limit Reached</Text>
      <Text style={[styles.sub, { color: t.muted }]}>
        You've put in an incredible {DAILY_CAP_HOURS} hours today. FocusFlow is locked on this device until midnight so your brain can sleep, recover, and come back sharper tomorrow.
      </Text>

      <View style={[styles.timerBox, { backgroundColor: t.card, borderColor: t.border }]}>
        <Text style={[styles.timerLbl, { color: t.muted }]}>UNLOCKS AT MIDNIGHT IN</Text>
        <Text style={[styles.timerVal, { color: t.text }]}>{fmtCountdown(msLeft)}</Text>
      </View>

      <View style={styles.row}>
        <Pill icon="checkmark-circle" value={`${DAILY_CAP_HOURS} hrs`} label="Focus Done" color={t.ok} />
        <Pill icon="bed" value={`${SLEEP_HOURS} hrs`} label="Sleep" color={t.primary} />
        <Pill icon="cafe" value={`${REST_HOURS} hrs`} label="Rest & Life" color={t.warn} />
      </View>

      <Text style={[styles.foot, { color: t.muted }]}>
        Hard daily cap active (24h = 14h focus + 8h sleep + 2h rest). No override is available today.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  iconRing: { width: 92, height: 92, borderRadius: 46, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  kicker: { fontSize: 12, fontWeight: '800', letterSpacing: 1.4, marginBottom: 8 },
  title: { fontSize: 26, fontWeight: '800', textAlign: 'center', marginBottom: 10 },
  sub: { fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 340, marginBottom: 24 },
  timerBox: { width: '100%', maxWidth: 340, borderWidth: 1, borderRadius: R.card, paddingVertical: 18, paddingHorizontal: 20, alignItems: 'center', marginBottom: 18 },
  timerLbl: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2, marginBottom: 6 },
  timerVal: { fontSize: 38, fontWeight: '800', fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', gap: 10, width: '100%', maxWidth: 340, marginBottom: 22 },
  pill: { flex: 1, borderWidth: 1, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 8, alignItems: 'center', gap: 4 },
  pillVal: { fontSize: 16, fontWeight: '800' },
  pillLbl: { fontSize: 11.5, fontWeight: '600' },
  foot: { fontSize: 12, textAlign: 'center', maxWidth: 320, lineHeight: 18 },
});
