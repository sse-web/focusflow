import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BUILT_IN, LANGUAGES, useT } from '../i18n';
import { downloadOne, useDownloads } from '../plugins/downloads';
import { useSettings } from '../settings';
import { R, useTheme } from '../theme';
import FullSheet from './FullSheet';

/** One row per language file found in locales/. Adding a file adds a row. */
export default function LanguageSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const tr = useT();
  const lang = useSettings((s) => s.lang);
  const set = useSettings((s) => s.set);
  const have = useDownloads((s) => s.languages);
  const [busy, setBusy] = useState('');
  const ready = (code: string) => BUILT_IN.includes(code) || have.includes(code);
  // Tapping a language that isn't on the phone yet downloads it, then switches to it.
  const choose = async (code: string) => {
    if (ready(code)) { set({ lang: code }); return; }
    setBusy(code);
    try { await downloadOne('languages', code); set({ lang: code }); }
    catch (e) { Alert.alert(tr('hub.failed'), (e as Error).message); }
    finally { setBusy(''); }
  };
  return (
    <FullSheet title={tr('set.langChoose')} onClose={onClose}>
      <View style={[styles.group, { backgroundColor: t.card, borderColor: t.border }]}>
        {LANGUAGES.map((l, i) => {
          const on = l.code === lang;
          return (
            <Pressable key={l.code} accessibilityRole="radio" accessibilityState={{ selected: on }} disabled={!!busy} onPress={() => { void choose(l.code); }}
              style={[styles.row, i < LANGUAGES.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.text, fontSize: 17, fontWeight: on ? '700' : '500' }}>{l.name}</Text>
                <Text style={{ color: t.muted, fontSize: 12.5, marginTop: 2 }}>{ready(l.code) ? l.code : `${l.code} · ${tr('hub.download')}`}</Text>
              </View>
              {busy === l.code ? <ActivityIndicator color={t.primary} /> : on ? <Ionicons name="checkmark-circle" size={24} color={t.primary} /> : <View style={[styles.ring, { borderColor: t.border }]} />}
            </Pressable>
          );
        })}
      </View>
    </FullSheet>
  );
}

const styles = StyleSheet.create({
  group: { borderWidth: 1, borderRadius: R.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  ring: { width: 24, height: 24, borderRadius: 12, borderWidth: 2 },
});
