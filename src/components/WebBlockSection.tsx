import React, { useEffect, useState } from 'react';
import { AppState, Linking, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FocusGuard } from '../../modules/focus-guard';
import { useT } from '../i18n';
import { SITE_PRESETS, useShield } from '../shield';
import { R, useTheme } from '../theme';
import Chip from './Chip';

/** "https://www.Example.com/path" -> "example.com". Returns null if it does not look like a website. */
export function cleanDomain(raw: string): string | null {
  const s = raw.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[/?#:]/)[0];
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s) ? s : null;
}

/** Full edition: block websites in supported browsers, and 18+ content. Needs the Accessibility service, which the user turns on in system settings. */
export default function WebBlockSection({ locked, focusLocked }: { locked: boolean; focusLocked: boolean }) {
  const t = useTheme();
  const tr = useT();
  const sh = useShield();
  const [on, setOn] = useState(FocusGuard.hasAccessibility());
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const card = { backgroundColor: t.card, borderColor: t.border };
  const muted = { color: t.muted, fontSize: 13, lineHeight: 19 };

  useEffect(() => {
    const check = () => setOn(FocusGuard.hasAccessibility());
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') check(); });
    const id = setInterval(check, 3000);
    return () => { sub.remove(); clearInterval(id); };
  }, []);

  const presetOn = (d: string[]) => d.every((x) => sh.sites.includes(x));
  const togglePreset = (d: string[]) => sh.update({ sites: presetOn(d) ? sh.sites.filter((x) => !d.includes(x)) : [...new Set([...sh.sites, ...d])] });
  const presetDomains = new Set(SITE_PRESETS.flatMap(([, d]) => d));
  const custom = sh.sites.filter((d) => !presetDomains.has(d));
  const add = () => {
    const d = cleanDomain(text);
    if (!d) { setErr(tr('web.err')); return; }
    sh.update({ sites: [...new Set([...sh.sites, d])] }); setText(''); setErr('');
  };

  return (
    <View>
      <Text style={[styles.label, { color: t.muted }]}>{tr('web.title')}</Text>
      {!on ? (
        <View style={[styles.box, card]}>
          <View style={styles.head}><Ionicons name="globe-outline" size={22} color={t.primary} /><Text style={{ color: t.text, fontWeight: '700', fontSize: 16 }}>{tr('web.enable.t')}</Text></View>
          <Text style={[muted, { marginTop: 8 }]}>{tr('web.enable.b')}</Text>
          <Pressable onPress={() => FocusGuard.openAccessibilitySettings()} accessibilityRole="button" style={[styles.cta, { backgroundColor: t.primary }]}>
            <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 15.5 }}>{tr('web.open')}</Text>
          </Pressable>
          <Text style={[muted, { marginTop: 12 }]}>{tr('web.find')}</Text>
          <Text style={[muted, { marginTop: 8 }]}>{tr('web.restricted')}</Text>
          <Pressable onPress={() => { void Linking.openSettings(); }} style={[styles.soft, { backgroundColor: t.primarySoft }]}><Text style={{ color: t.primary, fontWeight: '700' }}>{tr('web.appinfo')}</Text></Pressable>
        </View>
      ) : (
        <>
          <View style={styles.line}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={{ color: t.text }}>{tr('adult.t')}</Text>
              <Text style={muted}>{tr('adult.d')}</Text>
            </View>
            <Switch value={sh.adultOn} onValueChange={(v) => sh.update({ adultOn: v })} disabled={focusLocked} trackColor={{ true: t.primary }} />
          </View>
          <View style={[styles.line, { marginTop: 6 }]}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={{ color: t.text }}>{tr('web.block')}</Text>
              <Text style={muted}>{tr('web.block.d')}</Text>
            </View>
            <Switch value={sh.webOn} onValueChange={(v) => sh.update({ webOn: v })} disabled={locked} trackColor={{ true: t.primary }} />
          </View>
          <View style={styles.wrap}>
            {SITE_PRESETS.map(([name, d]) => <Chip key={name} label={name} selected={presetOn(d)} disabled={locked} onPress={() => togglePreset(d)} />)}
          </View>
          {custom.length > 0 ? <View style={[styles.wrap, { marginTop: 4 }]}>{custom.map((d) => <Chip key={d} label={`${d}  ✕`} selected disabled={locked} onPress={() => sh.update({ sites: sh.sites.filter((x) => x !== d) })} />)}</View> : null}
          <View style={styles.addRow}>
            <TextInput value={text} onChangeText={(v) => { setText(v); setErr(''); }} onSubmitEditing={add} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder={tr('web.add.ph')}
              placeholderTextColor={t.muted} style={[styles.input, { backgroundColor: t.card, borderColor: t.border, color: t.text }]} />
            <Pressable onPress={add} disabled={locked} accessibilityRole="button" style={[styles.addBtn, { backgroundColor: t.primarySoft, opacity: locked ? 0.5 : 1 }]}><Text style={{ color: t.primary, fontWeight: '700' }}>{tr('web.add')}</Text></Pressable>
          </View>
          {err ? <Text style={{ color: t.danger, marginTop: 6 }}>{err}</Text> : null}
          <Text style={[muted, { marginTop: 10 }]}>{tr('web.note')}</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '600', letterSpacing: 1, marginTop: 20, marginBottom: 8, textTransform: 'uppercase' },
  box: { borderWidth: 1, borderRadius: R.card, padding: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cta: { height: 50, borderRadius: R.button - 2, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  soft: { height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  line: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  addRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  input: { flex: 1, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15.5 },
  addBtn: { paddingHorizontal: 18, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
