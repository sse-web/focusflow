import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BUILT_IN, LANGUAGES, useT } from '../i18n';
import { usePlugins } from '../plugins/bridge';
import PluginNotice from './PluginNotice';
import { useSettings } from '../settings';
import { R, useTheme } from '../theme';
import FullSheet from './FullSheet';

/** One row per language file found in locales/. Adding a file adds a row. */
export default function LanguageSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const more = usePlugins().language?.ready ?? false;
  const list = LANGUAGES.filter((l) => more || BUILT_IN.includes(l.code));
  const tr = useT();
  const lang = useSettings((s) => s.lang);
  const set = useSettings((s) => s.set);
  return (
    <FullSheet title={tr('set.langChoose')} onClose={onClose}>
      <View style={[styles.group, { backgroundColor: t.card, borderColor: t.border }]}>
        {list.map((l, i) => {
          const on = l.code === lang;
          return (
            <Pressable key={l.code} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => set({ lang: l.code })}
              style={[styles.row, i < list.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.text, fontSize: 17, fontWeight: on ? '700' : '500' }}>{l.name}</Text>
                <Text style={{ color: t.muted, fontSize: 12.5, marginTop: 2 }}>{l.code}</Text>
              </View>
              {on ? <Ionicons name="checkmark-circle" size={24} color={t.primary} /> : <View style={[styles.ring, { borderColor: t.border }]} />}
            </Pressable>
          );
        })}
      </View>
      <PluginNotice id="language" />
    </FullSheet>
  );
}

const styles = StyleSheet.create({
  group: { borderWidth: 1, borderRadius: R.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  ring: { width: 24, height: 24, borderRadius: 12, borderWidth: 2 },
});
