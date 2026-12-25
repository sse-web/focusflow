import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { FocusGuard } from '../../modules/focus-guard';
import { isFull } from '../edition';
import { useT } from '../i18n';
import { useShield } from '../shield';
import { useTheme } from '../theme';
import Chip from './Chip';

function Words({ title, placeholder, items, locked, onChange }: { title: string; placeholder: string; items: string[]; locked: boolean; onChange: (next: string[]) => void }) {
  const t = useTheme();
  const tr = useT();
  const [text, setText] = useState('');
  const add = () => {
    const v = text.trim().slice(0, 60);
    // Very short words would match almost anything.
    if (locked || v.length < 2) return;
    if (!items.some((x) => x.toLowerCase() === v.toLowerCase())) onChange([...items, v]);
    setText('');
  };
  return (
    <View style={{ marginTop: 10 }}>
      <Text style={{ color: t.text, fontWeight: '600', marginBottom: 8 }}>{title}</Text>
      <View style={styles.wrap}>
        {items.map((w) => <Chip key={w} label={`${w}  ✕`} selected disabled={locked} onPress={() => onChange(items.filter((x) => x !== w))} />)}
      </View>
      <View style={styles.row}>
        <TextInput value={text} onChangeText={setText} onSubmitEditing={add} editable={!locked} autoCapitalize="none" placeholder={placeholder}
          placeholderTextColor={t.muted} style={[styles.input, { backgroundColor: t.card, borderColor: t.border, color: t.text }]} />
        <Pressable onPress={add} disabled={locked} accessibilityRole="button" style={[styles.btn, { backgroundColor: t.primarySoft, opacity: locked ? 0.5 : 1 }]}>
          <Text style={{ color: t.primary, fontWeight: '700' }}>{tr('web.add')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** The words and channels that mark a video as study content, so app timers pause while it plays. */
export default function StudySection({ locked }: { locked: boolean }) {
  const t = useTheme();
  const tr = useT();
  const keywords = useShield((s) => s.studyKeywords);
  const channels = useShield((s) => s.studyChannels);
  const update = useShield((s) => s.update);
  const muted = { color: t.muted, fontSize: 12.5, lineHeight: 18 };
  return (
    <View>
      <Text style={[styles.label, { color: t.muted }]}>{tr('study.title')}</Text>
      <Text style={muted}>{isFull ? tr('study.desc') : tr('study.lite')}</Text>
      {isFull && !FocusGuard.hasAccessibility() ? (
        <Pressable onPress={() => FocusGuard.openAccessibilitySettings()}><Text style={{ color: t.danger, marginTop: 8 }}>{tr('study.needAccess')}</Text></Pressable>
      ) : null}
      {isFull ? (
        <>
          <Words title={tr('study.keywords')} placeholder={tr('study.keywordPh')} items={keywords} locked={locked} onChange={(v) => update({ studyKeywords: v })} />
          <Words title={tr('study.channels')} placeholder={tr('study.channelPh')} items={channels} locked={locked} onChange={(v) => update({ studyChannels: v })} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '700', marginTop: 18, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  row: { flexDirection: 'row', gap: 10 },
  input: { flex: 1, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10 },
  btn: { paddingHorizontal: 18, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
