import React from 'react';
import { Pressable, Share, Text, View } from 'react-native';
import { tierOf, timeBadge } from '../badges';
import { levelInfo } from '../progress';
import { useProgressInfo } from '../progressStore';
import { useStore } from '../store';
import { useTheme } from '../theme';
import Badge from './Badge';

/** What the finished session earned. */
export default function SessionResult({ id }: { id: string | null }) {
  const t = useTheme();
  const s = useStore((x) => x.sessions.find((v) => v.id === id));
  const { info } = useProgressInfo();
  if (!s) return null;
  const before = levelInfo(info.xp - (s.xp ?? s.minutes));
  const b = timeBadge(s.minutes);
  return (
    <View style={{ alignItems: 'center', marginTop: 12, gap: 4 }}>
      {b ? <Badge svg={b.svg} size={110} /> : null}
      {b ? <Text style={{ color: t.text, fontWeight: '800' }}>{b.title}</Text> : null}
      <Text style={{ color: t.primary, fontWeight: '700' }}>{s.minutes} min · +{s.xp ?? s.minutes} XP</Text>
      {info.level > before.level ? (
        <View style={{ alignItems: 'center' }}>
          <Text style={{ color: t.ok, fontWeight: '800' }}>Level up! {before.level} → {info.level}</Text>
          <Badge svg={tierOf(info.level).svg} size={80} />
        </View>
      ) : null}
      <Pressable onPress={() => { void Share.share({ message: `I focused for ${s.minutes} min on FocusFlow${b ? ` and earned the ${b.title} badge` : ''}. Level ${info.level}, ${info.title}.` }); }} hitSlop={10}>
        <Text style={{ color: t.primary, fontWeight: '700', paddingVertical: 6 }}>Share</Text>
      </Pressable>
    </View>
  );
}
