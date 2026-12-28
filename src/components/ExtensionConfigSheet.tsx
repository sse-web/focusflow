import React from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { defaultOptionsOf, type PluginExtension } from '../plugins/engine';
import { usePluginOptions, usePluginOptionsStore } from '../plugins/optionsStore';
import { R, useTheme } from '../theme';
import FullSheet from './FullSheet';

/** A plugin's own settings, built from its optionsSchema. */
export default function ExtensionConfigSheet({ ext, onClose }: { ext: PluginExtension; onClose: () => void }) {
  const t = useTheme();
  const opts = usePluginOptions(ext);
  const setOption = usePluginOptionsStore((s) => s.setOption);
  const resetOptions = usePluginOptionsStore((s) => s.resetOptions);
  const schema = ext.optionsSchema ?? [];
  const defaults = defaultOptionsOf(ext);

  return (
    <FullSheet title={`${ext.name} Options`} onClose={onClose}>
      {schema.map((f) => {
        const val = opts[f.key] ?? defaults[f.key];
        return (
          <View key={f.key} style={[styles.card, { backgroundColor: t.card, borderColor: t.border }]}>
            <View style={styles.row}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={{ color: t.text, fontSize: 15, fontWeight: '700' }}>{f.label}</Text>
                {f.desc ? <Text style={{ color: t.muted, fontSize: 12, marginTop: 2 }}>{f.desc}</Text> : null}
              </View>
              {f.type === 'boolean' ? (
                <Switch value={Boolean(val)} onValueChange={(v) => setOption(ext.id, f.key, v)} trackColor={{ true: t.primary }} />
              ) : f.type === 'number' ? (
                <View style={styles.stepper}>
                  <Pressable onPress={() => setOption(ext.id, f.key, Math.max(f.min ?? 0, Number(val) - (f.step ?? 1)))} style={[styles.stepBtn, { backgroundColor: t.primarySoft }]}>
                    <Text style={{ color: t.primary, fontWeight: '800' }}>−</Text>
                  </Pressable>
                  <Text style={{ color: t.text, fontWeight: '800', minWidth: 32, textAlign: 'center' }}>{val}</Text>
                  <Pressable onPress={() => setOption(ext.id, f.key, Math.min(f.max ?? 999, Number(val) + (f.step ?? 1)))} style={[styles.stepBtn, { backgroundColor: t.primarySoft }]}>
                    <Text style={{ color: t.primary, fontWeight: '800' }}>+</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
            {f.type === 'choice' ? (
              <View style={[styles.chips, { marginTop: 10 }]}>
                {f.choices.map((c) => {
                  const active = val === c;
                  return (
                    <Pressable key={c} onPress={() => setOption(ext.id, f.key, c)}
                      style={[styles.choice, { backgroundColor: active ? t.primary : t.primarySoft }]}>
                      <Text style={{ color: active ? t.onPrimary : t.primary, fontSize: 12, fontWeight: '700' }}>{c}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>
        );
      })}

      {schema.length ? (
        <Pressable onPress={() => resetOptions(ext.id)} style={[styles.resetBtn, { borderColor: t.border }]}>
          <Text style={{ color: t.muted, fontWeight: '700', fontSize: 13 }}>Reset to defaults</Text>
        </Pressable>
      ) : null}
    </FullSheet>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: R.card, padding: 14, marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  choice: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  resetBtn: { borderWidth: 1, borderRadius: 14, paddingVertical: 12, alignItems: 'center', marginTop: 18 },
});
