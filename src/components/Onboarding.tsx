import React, { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { FocusGuard } from '../../modules/focus-guard';
import { useT } from '../i18n';
import { useSettings } from '../settings';
import { R, useTheme } from '../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export default function Onboarding() {
  const t = useTheme();
  const tr = useT();
  const insets = useSafeAreaInsets();
  const set = useSettings((s) => s.set);
  const [step, setStep] = useState(0);
  const [usage, setUsage] = useState(FocusGuard.hasUsageAccess());
  const [overlay, setOverlay] = useState(FocusGuard.hasOverlayPermission());

  // Re-check when the user comes back from the system settings page.
  useEffect(() => {
    const check = () => { setUsage(FocusGuard.hasUsageAccess()); setOverlay(FocusGuard.hasOverlayPermission()); };
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') check(); });
    return () => sub.remove();
  }, []);

  const finish = () => set({ onboarded: true });
  const slides: { icon: IconName; title: string; body: string }[] = [
    { icon: 'timer-outline', title: tr('ob.t1'), body: tr('ob.b1') },
    { icon: 'shield-checkmark-outline', title: tr('ob.t2'), body: tr('ob.b2') },
    { icon: 'rocket-outline', title: tr('ob.t3'), body: tr('ob.b3') },
  ];
  const s = slides[step];
  const last = step === slides.length - 1;

  const Perm = ({ title, why, ok, onPress }: { title: string; why: string; ok: boolean; onPress: () => void }) => (
    <View style={[styles.perm, { backgroundColor: t.card, borderColor: t.border }]}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.text, fontWeight: '600', fontSize: 15 }}>{title}</Text>
        <Text style={{ color: t.muted, fontSize: 12.5, marginTop: 2 }}>{why}</Text>
      </View>
      {ok
        ? <View style={styles.ok}><Ionicons name="checkmark-circle" size={20} color={t.ok} /><Text style={{ color: t.ok, fontWeight: '600', fontSize: 13 }}>{tr('ob.granted')}</Text></View>
        : <Pressable onPress={onPress} accessibilityRole="button" style={[styles.allow, { backgroundColor: t.primarySoft }]}><Text style={{ color: t.primary, fontWeight: '700' }}>{tr('ob.allow')}</Text></Pressable>}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24, paddingHorizontal: 24 }}>
      <View style={styles.top}>
        <View style={styles.dots}>
          {slides.map((_, i) => <View key={i} style={[styles.dot, { backgroundColor: i === step ? t.primary : t.border, width: i === step ? 22 : 8 }]} />)}
        </View>
        {!last ? <Pressable onPress={finish} hitSlop={10}><Text style={{ color: t.muted, fontWeight: '600' }}>{tr('ob.skip')}</Text></Pressable> : <View />}
      </View>

      <View style={styles.mid}>
        <View style={[styles.hero, { backgroundColor: t.primarySoft }]}><Ionicons name={s.icon} size={56} color={t.primary} /></View>
        <Text style={{ color: t.text, fontSize: 28, fontWeight: '700', letterSpacing: -0.5, textAlign: 'center', marginTop: 28 }}>{s.title}</Text>
        <Text style={{ color: t.muted, fontSize: 16, lineHeight: 24, textAlign: 'center', marginTop: 12, maxWidth: 320 }}>{s.body}</Text>
        {step === 1 && FocusGuard.available ? (
          <View style={{ alignSelf: 'stretch', marginTop: 24, gap: 10 }}>
            <Perm title={tr('ob.usage')} why={tr('ob.usageWhy')} ok={usage} onPress={FocusGuard.openUsageAccessSettings} />
            <Perm title={tr('ob.overlay')} why={tr('ob.overlayWhy')} ok={overlay} onPress={FocusGuard.openOverlaySettings} />
          </View>
        ) : null}
      </View>

      <Pressable onPress={() => (last ? finish() : setStep(step + 1))} accessibilityRole="button" style={[styles.cta, { backgroundColor: t.primary }]}>
        <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>{last ? tr('ob.go') : tr('ob.next')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', height: 32 },
  dots: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  dot: { height: 8, borderRadius: 4 },
  mid: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hero: { width: 120, height: 120, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  perm: { borderWidth: 1, borderRadius: R.card - 4, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  allow: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12 },
  ok: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cta: { height: 56, borderRadius: R.button, alignItems: 'center', justifyContent: 'center' },
});
