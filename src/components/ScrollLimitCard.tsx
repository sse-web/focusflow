import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { FocusGuard } from '../../modules/focus-guard';
import { useT } from '../i18n';
import { SHORT_PLATFORMS, ScrollLimit, useShield } from '../shield';
import { R, useTheme } from '../theme';
import Chip from './Chip';

const CHOICES = [25, 50, 100];

/** Full edition: a daily cap on Shorts and Reels swipes. */
export default function ScrollLimitCard({ locked }: { locked: boolean }) {
  const t = useTheme();
  const tr = useT();
  const limit = useShield((s) => s.scrollLimit);
  const shieldOn = useShield((s) => s.enabled);
  const update = useShield((s) => s.update);
  const [total, setTotal] = useState(() => FocusGuard.getScrollStats().total);
  const [access, setAccess] = useState(() => FocusGuard.hasAccessibility());
  const [custom, setCustom] = useState('');
  const set = (patch: Partial<ScrollLimit>) => update({ scrollLimit: { ...limit, ...patch } });
  const muted = { color: t.muted, fontSize: 12.5, lineHeight: 18 };

  useEffect(() => {
    const id = setInterval(() => { setTotal(FocusGuard.getScrollStats().total); setAccess(FocusGuard.hasAccessibility()); }, 2000);
    return () => clearInterval(id);
  }, []);

  const saveCustom = () => {
    const n = parseInt(custom, 10);
    if (!locked && n >= 1) set({ dailyLimit: Math.min(n, 9999) });
    setCustom('');
  };

  return (
    <View>
      <Text style={[styles.label, { color: t.muted }]}>{tr('scroll.title')}</Text>
      <View style={[styles.card, { backgroundColor: t.card, borderColor: t.border }]}>
        <View style={styles.row}>
          <Text style={[muted, { flex: 1 }]}>{tr('scroll.desc')}</Text>
          <Switch value={limit.enabled} disabled={locked} onValueChange={(v) => set({ enabled: v })} trackColor={{ true: t.primary }} accessibilityLabel={tr('scroll.title')} />
        </View>
        {limit.enabled && (!access || !shieldOn) ? (
          <Pressable onPress={() => FocusGuard.openAccessibilitySettings()} disabled={access}>
            <Text style={{ color: t.danger, marginTop: 8 }}>{!shieldOn ? tr('timer.needShield') : tr('scroll.needAccess')}</Text>
          </Pressable>
        ) : null}
        {limit.enabled ? (
          <>
            <Text style={{ color: t.text, fontWeight: '700', marginTop: 12, marginBottom: 6 }}>{tr('scroll.today').replace('{n}', String(total)).replace('{limit}', String(limit.dailyLimit))}</Text>
            <View style={[styles.track, { backgroundColor: t.primarySoft }]}>
              <View style={{ height: '100%', width: `${Math.min(100, (total / limit.dailyLimit) * 100)}%`, backgroundColor: total >= limit.dailyLimit ? t.danger : t.primary }} />
            </View>
            <View style={styles.wrap}>
              {CHOICES.map((n) => <Chip key={n} label={String(n)} selected={limit.dailyLimit === n} disabled={locked} onPress={() => set({ dailyLimit: n })} />)}
              <TextInput value={custom} onChangeText={(v) => setCustom(v.replace(/\D/g, ''))} onSubmitEditing={saveCustom} onBlur={saveCustom} editable={!locked} keyboardType="number-pad" maxLength={4}
                placeholder={CHOICES.includes(limit.dailyLimit) ? tr('scroll.custom') : String(limit.dailyLimit)} placeholderTextColor={t.muted}
                style={[styles.input, { borderColor: CHOICES.includes(limit.dailyLimit) ? t.border : t.primary, color: t.text }]} />
            </View>
            <View style={styles.wrap}>
              {SHORT_PLATFORMS.map(([name, pkgs]) => {
                const on = pkgs.every((p) => limit.apps.includes(p));
                return <Chip key={name} label={name} selected={on} disabled={locked}
                  onPress={() => set({ apps: on ? limit.apps.filter((p) => !pkgs.includes(p)) : [...new Set([...limit.apps, ...pkgs])] })} />;
              })}
            </View>
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '700', marginTop: 18, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.6 },
  card: { borderWidth: 1, borderRadius: R.card, padding: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', marginBottom: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  input: { borderWidth: 1, borderRadius: 99, paddingHorizontal: 14, paddingVertical: 6, minWidth: 90, marginBottom: 8 },
});
