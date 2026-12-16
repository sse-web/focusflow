import React, { useEffect, useState } from 'react';
import { AppState, Linking, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FocusGuard } from '../../modules/focus-guard';
import { SITE_PRESETS, useShield } from '../shield';
import { R, useTheme } from '../theme';
import Chip from './Chip';

/** "https://www.Example.com/path" -> "example.com". Returns null if it does not look like a website. */
export function cleanDomain(raw: string): string | null {
  const s = raw.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[/?#:]/)[0];
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s) ? s : null;
}

/** Full edition: block websites in supported browsers. Needs the Accessibility service, which the user turns on in system settings. */
export default function WebBlockSection({ locked }: { locked: boolean }) {
  const t = useTheme();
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
    if (!d) { setErr('Enter a website such as example.com'); return; }
    sh.update({ sites: [...new Set([...sh.sites, d])] }); setText(''); setErr('');
  };

  return (
    <View>
      <Text style={[styles.label, { color: t.muted }]}>Blocked websites</Text>
      {!on ? (
        <View style={[styles.box, card]}>
          <View style={styles.head}><Ionicons name="globe-outline" size={22} color={t.primary} /><Text style={{ color: t.text, fontWeight: '700', fontSize: 16 }}>Block websites</Text></View>
          <Text style={[muted, { marginTop: 8 }]}>
            To block websites, FocusFlow uses Android's Accessibility service. It reads only the address bar of supported browsers (Chrome, Firefox, Edge, Brave, Opera, Samsung Internet, DuckDuckGo, Vivaldi, Kiwi) to check the site name, and only while Shield is active. It never records, stores or sends what you browse, and it does not read other apps, passwords or messages.
          </Text>
          <Pressable onPress={() => FocusGuard.openAccessibilitySettings()} accessibilityRole="button" style={[styles.cta, { backgroundColor: t.primary }]}>
            <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 15.5 }}>Open Accessibility settings</Text>
          </Pressable>
          <Text style={[muted, { marginTop: 12 }]}>Find FocusFlow under Installed apps (or Downloaded apps) and turn it on.</Text>
          <Text style={[muted, { marginTop: 8 }]}>
            If the switch is greyed out with "Restricted setting": open App info, tap the three dots at the top right, choose Allow restricted settings, then try again.
          </Text>
          <Pressable onPress={() => { void Linking.openSettings(); }} style={[styles.soft, { backgroundColor: t.primarySoft }]}><Text style={{ color: t.primary, fontWeight: '700' }}>Open App info</Text></Pressable>
        </View>
      ) : (
        <>
          <View style={styles.line}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={{ color: t.text }}>Block these websites</Text>
              <Text style={muted}>Blocked during focus sessions, schedules and bedtime, in supported browsers.</Text>
            </View>
            <Switch value={sh.webOn} onValueChange={(v) => sh.update({ webOn: v })} disabled={locked} trackColor={{ true: t.primary }} />
          </View>
          <View style={styles.wrap}>
            {SITE_PRESETS.map(([name, d]) => <Chip key={name} label={name} selected={presetOn(d)} disabled={locked} onPress={() => togglePreset(d)} />)}
          </View>
          {custom.length > 0 ? <View style={[styles.wrap, { marginTop: 4 }]}>{custom.map((d) => <Chip key={d} label={`${d}  ✕`} selected disabled={locked} onPress={() => sh.update({ sites: sh.sites.filter((x) => x !== d) })} />)}</View> : null}
          <View style={styles.addRow}>
            <TextInput value={text} onChangeText={(v) => { setText(v); setErr(''); }} onSubmitEditing={add} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="Add a website, e.g. example.com"
              placeholderTextColor={t.muted} style={[styles.input, { backgroundColor: t.card, borderColor: t.border, color: t.text }]} />
            <Pressable onPress={add} disabled={locked} accessibilityRole="button" style={[styles.addBtn, { backgroundColor: t.primarySoft, opacity: locked ? 0.5 : 1 }]}><Text style={{ color: t.primary, fontWeight: '700' }}>Add</Text></Pressable>
          </View>
          {err ? <Text style={{ color: t.danger, marginTop: 6 }}>{err}</Text> : null}
          <Text style={[muted, { marginTop: 10 }]}>
            Only the browsers listed above are covered. To stop someone switching to another browser, add that browser to your blocked apps. Websites are blocked in whole, with no unlock option.
          </Text>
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
