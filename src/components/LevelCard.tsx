import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { tierOf } from '../badges';
import type { levelInfo } from '../progress';
import { useTheme } from '../theme';
import Badge from './Badge';
import LevelsSheet from './LevelsSheet';

/** Current level, progress, and the level coming next. Tap it to see every tier. */
export default function LevelCard({ info }: { info: ReturnType<typeof levelInfo> }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const max = info.level >= 100;
  const pct = `${Math.round(Math.max(0, Math.min(1, info.pct)) * 100)}%` as `${number}%`;
  const side = (level: number, dim?: boolean) => (
    <View style={{ alignItems: 'center' }}>
      <Badge svg={tierOf(level).svg} size={64} dim={dim} />
      <Text style={{ color: t.muted, fontSize: 12 }}>Level {level}</Text>
    </View>
  );
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel="Show all levels"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, marginBottom: 12, borderRadius: 22, borderWidth: 1, backgroundColor: t.card, borderColor: t.border }}>
        {side(info.level)}
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ color: t.text, fontWeight: '700' }}>{max ? 'Top level' : 'Upcoming Level'} ›</Text>
          <View style={{ alignSelf: 'stretch', height: 6, borderRadius: 3, backgroundColor: t.border, marginVertical: 12 }}>
            <View style={{ width: pct, height: 6, borderRadius: 3, backgroundColor: t.ok }} />
            <View style={{ position: 'absolute', left: pct, top: -3, marginLeft: -6, width: 12, height: 12, borderRadius: 6, backgroundColor: t.ok }} />
          </View>
          <Text style={{ color: t.muted, fontSize: 12 }}>{max ? `${info.xp} XP` : `${info.xp} / ${info.to} XP`}</Text>
        </View>
        {side(Math.min(100, info.level + 1), !max)}
      </Pressable>
      {open ? <LevelsSheet info={info} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
