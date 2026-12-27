import React from 'react';
import { Text, View } from 'react-native';
import { useT } from '../i18n';
import { CONTACT_EMAIL, POLICY_SECTIONS } from '../privacy';
import { useTheme } from '../theme';
import FullSheet from './FullSheet';

export default function PrivacySheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const tr = useT();
  return (
    <FullSheet title={tr('pol.title')} onClose={onClose}>
      {POLICY_SECTIONS.map((s) => (
        <View key={s.h} style={{ marginBottom: 20 }}>
          <Text style={{ color: t.text, fontWeight: '700', fontSize: 16, marginBottom: 6 }}>{s.h}</Text>
          <Text style={{ color: t.muted, fontSize: 14.5, lineHeight: 22 }}>{s.p}</Text>
        </View>
      ))}
      <Text style={{ color: t.muted, fontSize: 14.5 }}>Contact: {CONTACT_EMAIL}</Text>
    </FullSheet>
  );
}
