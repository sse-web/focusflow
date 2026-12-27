import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View, Pressable } from 'react-native';
import { addDaysTo, mondayOf } from '../plan';
import { dayMinutes } from '../stats';
import { fmtMin } from '../report';
import { useTheme } from '../theme';
import type { Session } from '../types';
import { fmtDate } from '../util/date';

const WEEKS = 16;
const OPACITY = [0, 0.3, 0.5, 0.75, 1];
const level = (m: number) => (m <= 0 ? 0 : m < 30 ? 1 : m < 60 ? 2 : m < 120 ? 3 : 4);

/** A calendar grid of the last 16 weeks. Darker squares are days with more focus time. */
export default function Heatmap({ sessions, today }: { sessions: Session[]; today: string }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const [sel, setSel] = useState<string | null>(null);
  const map = useMemo(() => dayMinutes(sessions), [sessions]);
  const start = addDaysTo(mondayOf(today), -(WEEKS - 1) * 7);
  const GAP = 3;
  const cell = Math.max(10, Math.floor((width - 32 - 30 - 22 - GAP * (WEEKS - 1)) / WEEKS));
  const active = [...map.entries()].filter(([d, m]) => m > 0 && d >= start && d <= today).length;

  return (
    <View style={[styles.card, { backgroundColor: t.card, borderColor: t.border }]}>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: 22, marginRight: 0 }}>
          {['M', '', 'W', '', 'F', '', ''].map((l, r) => <Text key={r} style={{ height: cell, marginBottom: GAP, fontSize: 10, color: t.muted, lineHeight: cell }}>{l}</Text>)}
        </View>
        <View style={{ flexDirection: 'row', gap: GAP }}>
          {Array.from({ length: WEEKS }, (_, w) => (
            <View key={w} style={{ gap: GAP }}>
              {Array.from({ length: 7 }, (_, r) => {
                const day = addDaysTo(start, w * 7 + r);
                const future = day > today;
                const m = map.get(day) ?? 0;
                return (
                  <Pressable key={r} disabled={future} onPress={() => setSel(day)} accessibilityLabel={`${fmtDate(day)}: ${m} minutes`}
                    style={{ width: cell, height: cell, borderRadius: 4, backgroundColor: future ? 'transparent' : m > 0 ? t.primary : t.border,
                      opacity: future ? 0 : m > 0 ? OPACITY[level(m)] : 0.5, borderWidth: sel === day ? 1.5 : 0, borderColor: t.text }} />
                );
              })}
            </View>
          ))}
        </View>
      </View>
      <View style={styles.foot}>
        <Text style={{ color: t.muted, fontSize: 12.5, flex: 1 }}>
          {sel ? `${fmtDate(sel)}: ${(map.get(sel) ?? 0) > 0 ? fmtMin(map.get(sel) ?? 0) : 'no focus'}` : `${active} focus day${active === 1 ? '' : 's'} in the last ${WEEKS} weeks. Tap a square.`}
        </Text>
        <Text style={{ color: t.muted, fontSize: 11 }}>Less </Text>
        {[1, 2, 3, 4].map((l) => <View key={l} style={{ width: 10, height: 10, borderRadius: 3, marginLeft: 3, backgroundColor: t.primary, opacity: OPACITY[l] }} />)}
        <Text style={{ color: t.muted, fontSize: 11 }}> More</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, padding: 14 },
  foot: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
});
