import React, { useEffect, useMemo, useState } from 'react';
import { AppState, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { FocusGuard } from '../../modules/focus-guard';
import { isFull } from '../edition';
import { useT, type Key } from '../i18n';
import { ensurePermission } from '../notifications';
import { useSettings } from '../settings';
import { R, useTheme } from '../theme';
import BatteryGuide from './BatteryGuide';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
type StepId = 'welcome' | 'how' | 'usage' | 'overlay' | 'restricted' | 'access' | 'battery' | 'ready';

/** A drawing of the App info page, with the three dots and the menu item to tap. */
function RestrictedPicture() {
  const t = useTheme();
  return (
    <View style={[styles.mock, { backgroundColor: t.card, borderColor: t.border }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.mockBar}>
        <Ionicons name="arrow-back" size={20} color={t.muted} />
        <Text style={{ color: t.text, fontWeight: '600', flex: 1, marginLeft: 12 }}>App info</Text>
        <View style={[styles.dots, { borderColor: t.primary, backgroundColor: t.primarySoft }]}><Ionicons name="ellipsis-vertical" size={20} color={t.primary} /></View>
      </View>
      <View style={[styles.menu, { backgroundColor: t.bg, borderColor: t.primary }]}>
        <Text style={{ color: t.text, fontSize: 13.5, fontWeight: '600' }}>Allow restricted settings</Text>
      </View>
      <Text style={{ color: t.primary, fontSize: 12, fontWeight: '700', alignSelf: 'flex-end', marginTop: 6, marginRight: 6 }}>1 → 2</Text>
    </View>
  );
}

export default function Onboarding() {
  const t = useTheme();
  const tr = useT();
  const insets = useSafeAreaInsets();
  const set = useSettings((s) => s.set);
  const native = FocusGuard.available;
  const steps: StepId[] = useMemo(() => [
    'welcome', 'how',
    ...(native ? (['usage', 'overlay'] as StepId[]) : []),
    ...(native && isFull ? (['restricted', 'access'] as StepId[]) : []),
    ...(native ? (['battery'] as StepId[]) : []),
    'ready',
  ], [native]);
  const [i, setI] = useState(0);
  const [guide, setGuide] = useState(false);
  const [usage, setUsage] = useState(FocusGuard.hasUsageAccess());
  const [overlay, setOverlay] = useState(FocusGuard.hasOverlayPermission());
  const [access, setAccess] = useState(FocusGuard.hasAccessibility());

  // Check again when the user comes back from a system settings page, and every couple of seconds.
  useEffect(() => {
    const check = () => { setUsage(FocusGuard.hasUsageAccess()); setOverlay(FocusGuard.hasOverlayPermission()); setAccess(FocusGuard.hasAccessibility()); };
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') check(); });
    const id = setInterval(check, 2000);
    return () => { sub.remove(); clearInterval(id); };
  }, []);

  const finish = () => set({ onboarded: true });
  const id = steps[i];
  const last = i === steps.length - 1;
  const batteryOpen = async () => {
    try { await Linking.sendIntent('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS'); } catch { try { await Linking.openSettings(); } catch { /* nothing else to try */ } }
  };

  const Btn = ({ label, onPress, primary }: { label: string; onPress: () => void; primary?: boolean }) => (
    <Pressable onPress={onPress} accessibilityRole="button" style={[styles.btn, primary ? { backgroundColor: t.primary } : { backgroundColor: t.primarySoft }]}>
      <Text style={{ color: primary ? t.onPrimary : t.primary, fontWeight: '700', fontSize: 15.5 }}>{label}</Text>
    </Pressable>
  );
  const Status = ({ ok }: { ok: boolean }) => ok ? (
    <View style={[styles.status, { backgroundColor: t.primarySoft }]}><Ionicons name="checkmark-circle" size={20} color={t.ok} /><Text style={{ color: t.ok, fontWeight: '700' }}>{tr('ob.granted')}</Text></View>
  ) : null;
  const Numbered = ({ keys }: { keys: Key[] }) => (
    <View style={{ alignSelf: 'stretch', marginTop: 18, gap: 10 }}>
      {keys.map((k, n) => (
        <View key={k} style={[styles.row, { backgroundColor: t.card, borderColor: t.border }]}>
          <View style={[styles.num, { backgroundColor: t.primarySoft }]}><Text style={{ color: t.primary, fontWeight: '700' }}>{n + 1}</Text></View>
          <Text style={{ color: t.text, flex: 1, fontSize: 15, lineHeight: 21 }}>{tr(k)}</Text>
        </View>
      ))}
    </View>
  );
  const Bullets = ({ keys }: { keys: Key[] }) => (
    <View style={{ alignSelf: 'stretch', marginTop: 18, gap: 10 }}>
      {keys.map((k) => (
        <View key={k} style={styles.bullet}><Ionicons name="checkmark-circle-outline" size={20} color={t.primary} /><Text style={{ color: t.text, flex: 1, fontSize: 15, lineHeight: 21 }}>{tr(k)}</Text></View>
      ))}
    </View>
  );

  const view = (): { icon: IconName; title: string; body: string; extra: React.ReactNode } => {
    switch (id) {
      case 'welcome': return { icon: 'timer-outline', title: tr('ob.t1'), body: tr('ob.b1'), extra: null };
      case 'how': return { icon: 'shield-checkmark-outline', title: tr('ob.t2'), body: tr('ob.b2'), extra: <Bullets keys={['ob.how1', 'ob.how2', 'ob.how3']} /> };
      case 'usage': return { icon: 'stats-chart-outline', title: tr('ob.us.t'), body: tr('ob.us.b'), extra: (
        <><Numbered keys={['ob.us1', 'ob.us2', 'ob.us3']} /><View style={styles.actions}><Status ok={usage} />{usage ? null : <Btn primary label={tr('ob.open')} onPress={() => FocusGuard.openUsageAccessSettings()} />}</View></>) };
      case 'overlay': return { icon: 'layers-outline', title: tr('ob.ov.t'), body: tr('ob.ov.b'), extra: (
        <><Numbered keys={['ob.ov1', 'ob.ov2', 'ob.ov3']} /><View style={styles.actions}><Status ok={overlay} />{overlay ? null : <Btn primary label={tr('ob.open')} onPress={() => FocusGuard.openOverlaySettings()} />}</View></>) };
      case 'restricted': return { icon: 'lock-open-outline', title: tr('ob.rs.t'), body: tr('ob.rs.b'), extra: (
        <><RestrictedPicture /><Numbered keys={['ob.rs1', 'ob.rs2', 'ob.rs3', 'ob.rs4']} />
          <View style={styles.actions}><Btn primary label={tr('web.appinfo')} onPress={() => { void Linking.openSettings(); }} /></View>
          <Text style={{ color: t.muted, fontSize: 13.5, lineHeight: 20, marginTop: 14 }}>{tr('ob.rs.note')}</Text></>) };
      case 'access': return { icon: 'globe-outline', title: tr('ob.ac.t'), body: tr('ob.ac.b'), extra: (
        <><Numbered keys={['ob.ac1', 'ob.ac2', 'ob.ac3']} /><View style={styles.actions}><Status ok={access} />{access ? null : <Btn primary label={tr('ob.ac.open')} onPress={() => FocusGuard.openAccessibilitySettings()} />}</View>
          {access ? null : <Text style={{ color: t.muted, fontSize: 13.5, lineHeight: 20, marginTop: 12 }}>{tr('web.restricted')}</Text>}</>) };
      case 'battery': return { icon: 'battery-charging-outline', title: tr('ob.bt.t'), body: tr('ob.bt.b'), extra: (
        <View style={styles.actions}>
          <Btn primary label={tr('ob.bt.open')} onPress={() => { void batteryOpen(); }} />
          <Btn label={tr('ob.bt.guide')} onPress={() => setGuide(true)} />
          <Btn label={tr('ob.nt')} onPress={() => { void ensurePermission(); }} />
        </View>) };
      default: return { icon: 'rocket-outline', title: tr('ob.t3'), body: tr('ob.b3'), extra: null };
    }
  };
  const v = view();
  const needsLater = (id === 'usage' && !usage) || (id === 'overlay' && !overlay) || (id === 'access' && !access);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }}>
      <View style={styles.top}>
        <View style={styles.progress}>{steps.map((s, n) => <View key={s} style={[styles.bar, { backgroundColor: n <= i ? t.primary : t.border }]} />)}</View>
        {!last ? <Pressable onPress={finish} hitSlop={10}><Text style={{ color: t.muted, fontWeight: '600' }}>{tr('ob.skip')}</Text></Pressable> : <View />}
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={[styles.hero, { backgroundColor: t.primarySoft }]}><Ionicons name={v.icon} size={40} color={t.primary} /></View>
        <Text style={{ color: t.text, fontSize: 26, fontWeight: '700', letterSpacing: -0.5, textAlign: 'center', marginTop: 20 }}>{v.title}</Text>
        <Text style={{ color: t.muted, fontSize: 15.5, lineHeight: 23, textAlign: 'center', marginTop: 10 }}>{v.body}</Text>
        {v.extra}
        {needsLater ? <Text style={{ color: t.muted, fontSize: 13, textAlign: 'center', marginTop: 16 }}>{tr('ob.later')}</Text> : null}
      </ScrollView>

      <View style={styles.footer}>
        {i > 0 ? <Pressable onPress={() => setI(i - 1)} accessibilityRole="button" style={[styles.back, { borderColor: t.border }]}><Text style={{ color: t.text, fontWeight: '600' }}>{tr('ob.back')}</Text></Pressable> : null}
        <Pressable onPress={() => (last ? finish() : setI(i + 1))} accessibilityRole="button" style={[styles.cta, { backgroundColor: t.primary }]}>
          <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>{last ? tr('ob.go') : tr('ob.next')}</Text>
        </Pressable>
      </View>
      {guide ? <BatteryGuide onClose={() => setGuide(false)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 24, height: 32 },
  progress: { flex: 1, flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  scroll: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 24, alignItems: 'center' },
  hero: { width: 84, height: 84, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: R.card - 4, padding: 14 },
  num: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  bullet: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  actions: { alignSelf: 'stretch', marginTop: 18, gap: 10, alignItems: 'stretch' },
  btn: { height: 50, borderRadius: R.button - 2, alignItems: 'center', justifyContent: 'center' },
  status: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 50, borderRadius: R.button - 2 },
  footer: { flexDirection: 'row', gap: 12, paddingHorizontal: 24, paddingTop: 8 },
  back: { height: 54, paddingHorizontal: 22, borderRadius: R.button, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  cta: { flex: 1, height: 54, borderRadius: R.button, alignItems: 'center', justifyContent: 'center' },
  mock: { alignSelf: 'stretch', borderWidth: 1, borderRadius: R.card, padding: 14, marginTop: 18 },
  mockBar: { flexDirection: 'row', alignItems: 'center' },
  dots: { width: 38, height: 38, borderRadius: 19, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  menu: { alignSelf: 'flex-end', borderWidth: 2, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, marginTop: 8 },
});
