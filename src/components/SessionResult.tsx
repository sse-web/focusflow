import React from 'react';
import { Text, View } from 'react-native';
import { timeBadge } from '../badges';
import { useStore } from '../store';
import { useTheme } from '../theme';
import Badge from './Badge';

/** What the finished session earned. */
export default function SessionResult({ id }: { id: string | null }) {
  const t = useTheme();
  const s = useStore((x) => x.sessions.find((v) => v.id === id));
  if (!s) return null;
  const b = timeBadge(s.minutes);
  return (
    <View style={{ alignItems: 'center', marginTop: 12, gap: 4 }}>
      {b ? <Badge svg={b.svg} size={110} /> : null}
      {b ? <Text style={{ color: t.text, fontWeight: '800' }}>{b.title}</Text> : null}
      <Text style={{ color: t.primary, fontWeight: '700' }}>{s.minutes} min · +{s.xp ?? s.minutes} XP</Text>
    </View>
  );
}
