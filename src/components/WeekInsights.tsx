import React from 'react';
import { Text, View } from 'react-native';
import { TIME_BADGES } from '../badges';
import { addDaysTo, mondayOf } from '../plan';
import type { Ctx } from '../progress';
import { minutesOn, streakDays } from '../stats';
import { useTheme } from '../theme';
import Badge from './Badge';

/** This week against the daily goal, and the next time badge to aim for. */
export default function WeekInsights({ ctx }: { ctx: Ctx }) {
  const t = useTheme();
  const goal = Math.max(1, ctx.goalMinutes);
  const days = ['M', 'T', 'W', 'Th', 'F', 'Sa', 'Su'].map((label, i) => {
    const date = addDaysTo(mondayOf(ctx.today), i);
    return { label, date, min: minutesOn(ctx.sessions, date) };
  });
  const top = Math.max(goal, ...days.map((d) => d.min));
  const colour = (min: number) => (min >= goal * 1.25 ? t.ok : min >= goal ? t.primary : t.muted);
  const past = days.filter((d) => d.date <= ctx.today);
  const share = (f: (m: number) => boolean) => Math.round((past.filter((d) => f(d.min)).length / Math.max(1, past.length)) * 100);
  const total = days.reduce((a, d) => a + d.min, 0);
  const best = Math.max(0, ...ctx.sessions.map((s) => s.minutes));
  const next = TIME_BADGES.find((b) => b.hours * 60 > best);
  const card = { backgroundColor: t.card, borderColor: t.border, borderWidth: 1, borderRadius: 22, padding: 14, marginBottom: 12 };
  return (
    <>
      <View style={card}>
        <Text style={{ color: t.text, fontSize: 24, fontWeight: '800' }}>{Math.floor(total / 60)}h {total % 60}m</Text>
        <Text style={{ color: t.muted, fontSize: 12 }}>This week · {streakDays(ctx.sessions, ctx.today)}-day streak</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', height: 120, marginTop: 10 }}>
          {days.map((d) => (
            <View key={d.date} style={{ alignItems: 'center' }}>
              <View style={{ width: 22, height: 4 + (d.min / top) * 90, borderRadius: 6, backgroundColor: d.min ? colour(d.min) : t.border }} />
              <Text style={{ color: d.date === ctx.today ? t.primary : t.muted, fontSize: 11, marginTop: 4 }}>{d.label}</Text>
            </View>
          ))}
        </View>
        <Text style={{ color: t.muted, fontSize: 12, marginTop: 8 }}>Goal not reached {share((m) => m < goal)}%</Text>
        <Text style={{ color: t.primary, fontSize: 12 }}>Goal completed {share((m) => m >= goal && m < goal * 1.25)}%</Text>
        <Text style={{ color: t.ok, fontSize: 12 }}>Over goal {share((m) => m >= goal * 1.25)}%</Text>
      </View>
      {next ? (
        <View style={[card, { alignItems: 'center' }]}>
          <Text style={{ color: t.text, fontWeight: '700', marginBottom: 6 }}>Upcoming badge</Text>
          <Badge svg={next.svg} size={84} />
          <Text style={{ color: t.text, fontWeight: '700' }}>{next.title}</Text>
          <Text style={{ color: t.muted, fontSize: 12 }}>Focus {next.hours}h in one session</Text>
        </View>
      ) : null}
    </>
  );
}
