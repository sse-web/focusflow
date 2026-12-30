import React from 'react';
import { Text, View } from 'react-native';
import { TIERS } from '../badges';
import type { levelInfo } from '../progress';
import { useTheme } from '../theme';
import Badge from './Badge';
import FullSheet from './FullSheet';

/** All nine tiers with the XP that unlocks each. */
export default function LevelsSheet({ info, onClose }: { info: ReturnType<typeof levelInfo>; onClose: () => void }) {
  const t = useTheme();
  return (
    <FullSheet title="All levels" onClose={onClose}>
      {TIERS.map((tier) => {
        const here = info.level >= tier.minLevel && info.level <= tier.maxLevel;
        const locked = info.level < tier.minLevel;
        return (
          <View key={tier.title} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, marginBottom: 8, borderRadius: 18, borderWidth: 1, backgroundColor: t.card, borderColor: here ? t.primary : t.border }}>
            <Badge svg={tier.svg} size={52} dim={locked} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.text, fontWeight: '800', fontSize: 16 }}>{tier.title}</Text>
              <Text style={{ color: t.muted, fontSize: 12 }}>Level {tier.minLevel}–{tier.maxLevel}</Text>
              <Text style={{ color: here ? t.primary : t.muted, fontSize: 12 }}>
                {here ? 'You are here' : locked ? `${tier.minXp - info.xp} XP to go` : 'Unlocked ✓'}
              </Text>
            </View>
            <Text style={{ color: t.text, fontWeight: '700' }}>{tier.minXp} XP</Text>
          </View>
        );
      })}
    </FullSheet>
  );
}
