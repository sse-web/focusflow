import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { addDaysTo, mondayOf } from '../plan';
import { ACHIEVEMENTS, treeKind } from '../progress';
import { TIME_BADGES, tierOf, timeBadge } from '../badges';
import Badge from './Badge';
import { useProgressInfo } from '../progressStore';
import { sessionDay } from '../stats';
import { useStore } from '../store';
import { R, useTheme } from '../theme';
import FullSheet from './FullSheet';
import Tree from './Tree';

/** Level and XP, the garden of trees from finished sessions, and the achievements. */
export default function ProgressSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const { ctx, done, info } = useProgressInfo();
  const tags = useStore((s) => s.tags);
  const card = { backgroundColor: t.card, borderColor: t.border };
  const colorOf = (n?: string | null) => tags.find((x) => x.name === n)?.color ?? t.ok;

  const week = useMemo(() => {
    const from = mondayOf(ctx.today), to = addDaysTo(from, 6);
    return ctx.sessions.filter((s) => { const d = sessionDay(s); return d >= from && d <= to; }).sort((a, b) => b.startedAt - a.startedAt).slice(0, 60);
  }, [ctx]);
  const totalTrees = ctx.sessions.filter((s) => s.isPomodoro).length;
  const list = [...ACHIEVEMENTS].sort((a, b) => Number(done.has(b.id)) - Number(done.has(a.id)));
  const Label = ({ text }: { text: string }) => <Text style={[styles.label, { color: t.muted }]}>{text.toUpperCase()}</Text>;

  return (
    <FullSheet title="Progress" onClose={onClose}>
      <View style={[styles.hero, card]}>
        <View style={styles.row}>
          <Badge svg={tierOf(info.level).svg} size={72} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.muted, fontSize: 12, letterSpacing: 1, fontWeight: '600' }}>LEVEL {info.level}</Text>
            <Text style={{ color: t.text, fontSize: 24, fontWeight: '700', letterSpacing: -0.4 }}>{info.title}</Text>
          </View>
        </View>
        <View style={[styles.track, { backgroundColor: t.primarySoft }]}><View style={{ width: `${Math.min(100, Math.max(2, info.pct * 100))}%`, height: '100%', backgroundColor: t.primary, borderRadius: 5 }} /></View>
        <Text style={{ color: t.muted, fontSize: 13 }}>{info.xp - info.from} / {info.to - info.from} XP to level {info.level + 1}</Text>
        <Text style={{ color: t.muted, fontSize: 12.5, marginTop: 8 }}>You earn 1 XP per focus minute, 5 per finished task and 25 per achievement.</Text>
      </View>

      <Label text="Your garden" />
      <View style={[styles.group, card]}>
        <Text style={{ color: t.text, fontWeight: '700', marginBottom: 8 }}>Time badges · only you see these</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {TIME_BADGES.map((b) => {
            const n = ctx.sessions.filter((s) => timeBadge(s.minutes)?.hours === b.hours).length;
            return (
              <View key={b.hours} style={{ width: '33%', alignItems: 'center', marginBottom: 8 }}>
                <Badge svg={b.svg} size={70} dim={!n} />
                <Text style={{ color: t.muted, fontSize: 11 }}>{b.title}{n ? ` ×${n}` : ''}</Text>
              </View>
            );
          })}
        </View>
      </View>
      <View style={[styles.group, card]}>
        {week.length === 0 ? (
          <Text style={{ color: t.muted, lineHeight: 21 }}>Finish a focus session to plant your first tree.</Text>
        ) : (
          <View style={styles.grid}>{week.map((s) => <Tree key={s.id} kind={treeKind(s)} color={colorOf(s.subjectTag)} size={42} />)}</View>
        )}
        <Text style={{ color: t.text, fontWeight: '600', marginTop: 12 }}>{week.length} this week · {totalTrees} in total</Text>
        <Text style={{ color: t.muted, fontSize: 12.5, marginTop: 4, lineHeight: 18 }}>
          Longer sessions grow bigger trees, coloured by subject. Finishing a session early only grows a sprout.
        </Text>
      </View>

      <Label text={`Achievements ${done.size}/${ACHIEVEMENTS.length}`} />
      {list.map((a) => {
        const v = Math.min(a.target, a.value(ctx));
        const ok = done.has(a.id);
        return (
          <View key={a.id} style={[styles.ach, card, !ok && { opacity: 0.85 }]}>
            <View style={[styles.aIcon, { backgroundColor: ok ? t.primarySoft : t.border }]}>
              <Ionicons name={a.icon as never} size={22} color={ok ? t.primary : t.muted} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.text, fontWeight: '700' }}>{a.title}</Text>
              <Text style={{ color: t.muted, fontSize: 12.5, marginTop: 1 }}>{a.desc}</Text>
              {ok ? null : <View style={[styles.mini, { backgroundColor: t.border }]}><View style={{ width: `${(v / a.target) * 100}%`, height: '100%', backgroundColor: t.primary, borderRadius: 3 }} /></View>}
            </View>
            {ok ? <Ionicons name="checkmark-circle" size={22} color={t.ok} /> : <Text style={{ color: t.muted, fontSize: 12.5 }}>{v}/{a.target}</Text>}
          </View>
        );
      })}
    </FullSheet>
  );
}

const styles = StyleSheet.create({
  hero: { borderWidth: 1, borderRadius: R.hero, padding: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  badge: { width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  track: { height: 10, borderRadius: 5, overflow: 'hidden', marginVertical: 14 },
  label: { fontSize: 12, fontWeight: '600', letterSpacing: 1, marginTop: 24, marginBottom: 10 },
  group: { borderWidth: 1, borderRadius: R.card, padding: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  ach: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 18, padding: 12, marginBottom: 8 },
  aIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  mini: { height: 5, borderRadius: 3, overflow: 'hidden', marginTop: 8 },
});
