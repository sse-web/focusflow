import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Share, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { authConfigured, useAuth } from '../auth';
import { fmtMin } from '../report';
import {
  addFriend, blockUser, createGroup, joinGroup, joinSocial, leaveGroup, leaveSocial, myStats, refresh, removeFriend, reportUser, respond, startGroup, useSocial, type Stats,
} from '../social';
import { code4, sharedStreak } from '../socialCore';
import { R, useTheme } from '../theme';
import Chip from './Chip';
import FullSheet from './FullSheet';
import LeaderboardSheet from './LeaderboardSheet';
import ProfileSheet, { type ProfileTarget } from './ProfileSheet';
import { pill } from '../presence';

/** Friends, a weekly leaderboard, and group focus rooms. */
export default function SocialSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const profile = useAuth((s) => s.profile);
  const s = useSocial();
  const [name, setName] = useState(profile?.name?.split(' ')[0] ?? '');
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [gMinutes, setGMinutes] = useState(25);
  const [gCode, setGCode] = useState('');
  const [now, setNow] = useState(Date.now());
  const [boardOpen, setBoardOpen] = useState(false);
  const [viewing, setViewing] = useState<ProfileTarget | 'me' | null>(null);
  const [onBoard, setOnBoard] = useState(true);
  const card = { backgroundColor: t.card, borderColor: t.border };
  const input = [styles.input, { backgroundColor: t.card, borderColor: t.border, color: t.text }];

  useEffect(() => { if (s.joined) void refresh(); }, [s.joined]);
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);

  const mine: Stats = useMemo(() => myStats(), [s.friends]);
  const rows = useMemo(() => {
    const me = { id: 'me', name: `${s.name || 'You'} (you)`, stats: mine, me: true };
    return [me, ...s.friends.map((f) => ({ ...f, me: false }))].sort((a, b) => (b.stats?.weekMin ?? -1) - (a.stats?.weekMin ?? -1));
  }, [s.friends, s.name, mine]);

  const options = (id: string, who: string) => Alert.alert(who, undefined, [
    { text: 'Remove friend', onPress: () => { void removeFriend(id); } },
    { text: 'Block', style: 'destructive', onPress: () => { void blockUser(id); } },
    { text: 'Report', onPress: () => Alert.alert('Report this person?', 'Reports help keep FocusFlow friendly. After several reports from different people, a user is hidden.', [
      { text: 'Cancel', style: 'cancel' }, { text: 'Report', style: 'destructive', onPress: () => { void reportUser(id); } }]) },
    { text: 'Cancel', style: 'cancel' },
  ]);
  const confirmLeave = () => Alert.alert('Leave and delete profile?', 'This removes your name, friend code and shared numbers from the server, and removes you from your friends\' lists. Your data on this phone stays.', [
    { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { void leaveSocial(); } },
  ]);
  const Label = ({ text }: { text: string }) => <Text style={[styles.label, { color: t.muted }]}>{text.toUpperCase()}</Text>;

  if (!authConfigured || !profile) {
    return (
      <FullSheet title="Friends" onClose={onClose}>
        <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22 }}>
          {authConfigured ? 'Sign in with your SSE Account (the account button on Home) to study with friends. This is optional.' : 'Friends need sign-in, which is not set up in this build.'}
        </Text>
      </FullSheet>
    );
  }

  if (!s.joined) {
    const ok = name.trim().length >= 2;
    return (
      <FullSheet title="Friends" onClose={onClose}>
        <View style={[styles.box, card]}>
          <Ionicons name="people-outline" size={30} color={t.primary} />
          <Text style={{ color: t.text, fontSize: 20, fontWeight: '700', marginTop: 10 }}>Study with friends</Text>
          <Text style={{ color: t.muted, lineHeight: 21, marginTop: 6 }}>
            Add friends with a code, compare focus time each week, keep a streak together and focus in group rooms.
          </Text>
          <Text style={{ color: t.muted, lineHeight: 21, marginTop: 10, fontSize: 13.5 }}>
            Friends you accept see your display name, focus minutes this week and today, streak, level, number of trees and which of the last 30 days you focused. Nothing else. You can leave and delete it any time.
          </Text>
          <Text style={[styles.label, { color: t.muted }]}>DISPLAY NAME</Text>
          <TextInput value={name} onChangeText={setName} maxLength={20} placeholder="Your name (shown to friends)" placeholderTextColor={t.muted} style={input} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 }}>
            <Text style={{ color: t.text, flex: 1 }}>Show me on Global Leaderboard{'\n'}<Text style={{ color: t.muted, fontSize: 12 }}>Everyone can see your name, focus time, streak and level.</Text></Text>
            <Switch value={onBoard} onValueChange={setOnBoard} trackColor={{ true: t.primary }} />
          </View>
          {s.error ? <Text style={{ color: t.danger, marginTop: 10 }}>{s.error}</Text> : null}
          <Pressable disabled={!ok || s.busy} onPress={() => { void joinSocial(name, onBoard); }} accessibilityRole="button" style={[styles.cta, { backgroundColor: t.primary, opacity: ok && !s.busy ? 1 : 0.5 }]}>
            {s.busy ? <ActivityIndicator color={t.onPrimary} /> : <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>Join</Text>}
          </Pressable>
        </View>
      </FullSheet>
    );
  }

  const g = s.group;
  const left = g?.startAt ? Math.max(0, Math.ceil((g.startAt - now) / 1000)) : 0;
  const statusColor = (st: string) => (st === 'finished' ? t.ok : st === 'focusing' ? t.primary : t.muted);

  return (
    <FullSheet title="Friends" onClose={onClose}>
      <View style={[styles.box, card]}>
        <Text style={{ color: t.muted, fontSize: 12, letterSpacing: 1, fontWeight: '600' }}>YOUR FRIEND CODE</Text>
        <Text style={{ color: t.primary, fontSize: 32, fontWeight: '700', letterSpacing: 2, marginTop: 4 }}>{code4(s.code)}</Text>
        <Pressable onPress={() => { void Share.share({ message: `Study with me on FocusFlow! Add me with my friend code: ${code4(s.code)}` }); }} accessibilityRole="button" style={[styles.soft, { backgroundColor: t.primarySoft }]}>
          <Ionicons name="share-outline" size={18} color={t.primary} /><Text style={{ color: t.primary, fontWeight: '700' }}>Share my code</Text>
        </Pressable>
      </View>

      <Pressable onPress={() => setBoardOpen(true)} accessibilityRole="button" style={[styles.cta, { backgroundColor: t.primary }]}>
        <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>Leaderboard</Text>
      </Pressable>
      {boardOpen ? <LeaderboardSheet onClose={() => setBoardOpen(false)} /> : null}
      {viewing ? <ProfileSheet target={viewing === 'me' ? undefined : viewing} onClose={() => setViewing(null)} /> : null}

      <Label text="Add a friend" />
      <View style={styles.addRow}>
        <TextInput value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} maxLength={9} placeholder="Friend code" placeholderTextColor={t.muted} style={[...input, { flex: 1 }]} />
        <Pressable disabled={code.replace(/[^a-z0-9]/gi, '').length < 8} onPress={() => { void addFriend(code).then((r) => { setMsg(r); if (r.ok) setCode(''); }); }} accessibilityRole="button"
          style={[styles.addBtn, { backgroundColor: t.primary, opacity: code.replace(/[^a-z0-9]/gi, '').length < 8 ? 0.5 : 1 }]}>
          <Text style={{ color: t.onPrimary, fontWeight: '700' }}>Add</Text>
        </Pressable>
      </View>
      {msg ? <Text style={{ color: msg.ok ? t.ok : t.danger, marginTop: 8 }}>{msg.text}</Text> : null}

      {s.incoming.length > 0 ? (
        <>
          <Label text="Requests" />
          {s.incoming.map((r) => (
            <View key={r.id} style={[styles.row, card]}>
              <Text style={{ color: t.text, flex: 1, fontWeight: '600' }}>{r.name}</Text>
              <Pressable onPress={() => { void respond(r.id, false); }} style={[styles.small, { borderColor: t.border }]}><Text style={{ color: t.muted, fontWeight: '600' }}>Decline</Text></Pressable>
              <Pressable onPress={() => { void respond(r.id, true); }} style={[styles.small, { backgroundColor: t.primary, borderColor: t.primary }]}><Text style={{ color: t.onPrimary, fontWeight: '700' }}>Accept</Text></Pressable>
            </View>
          ))}
        </>
      ) : null}

      <Label text="This week" />
      {rows.map((r, i) => {
        const together = !r.me && r.stats ? sharedStreak(mine.days, r.stats.days) : 0;
        return (
          <Pressable key={r.id} onLongPress={() => { if (!r.me) options(r.id, r.name); }} onPress={() => setViewing(r.me ? 'me' : { id: r.id, fallbackName: r.name, fallbackStats: r.stats })} accessibilityLabel={`${r.name}, ${r.stats?.weekMin ?? 0} minutes this week`}
            style={[styles.row, card, r.me && { borderColor: t.primary }]}>
            <Text style={{ color: i === 0 ? t.warn : t.muted, width: 22, fontWeight: '700' }}>{i + 1}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.text, fontWeight: '700' }} numberOfLines={1}>{r.name}</Text>
              <Text style={{ color: t.muted, fontSize: 12.5, marginTop: 2 }}>
                {r.stats ? `Level ${r.stats.level} · ${r.stats.streak}-day streak · ${r.stats.trees} trees` : 'No stats yet'}
                {together > 0 ? ` · ${together} days together` : ''}
              </Text>
              {pill(s.live[r.id], now) ? <Text style={{ color: t.ok, fontSize: 12.5, fontWeight: '700' }}>● {pill(s.live[r.id], now)}</Text> : null}
            </View>
            <Text style={{ color: t.primary, fontWeight: '700' }}>{fmtMin(r.stats?.weekMin ?? 0)}</Text>
          </Pressable>
        );
      })}
      {s.friends.length === 0 ? <Text style={{ color: t.muted, marginTop: 6, lineHeight: 21 }}>No friends yet. Share your code, or enter a friend's code above.</Text> : <Text style={{ color: t.muted, fontSize: 12.5, marginTop: 4 }}>Tap anyone to view their profile. Hold a friend to remove, block or report.</Text>}

      <Label text="Group focus" />
      {g ? (
        <View style={[styles.box, card]}>
          <Text style={{ color: t.text, fontSize: 18, fontWeight: '700' }}>{g.name}</Text>
          <Text style={{ color: t.muted, marginTop: 2 }}>{g.minutes} minutes · code <Text style={{ color: t.primary, fontWeight: '700' }}>{g.code}</Text></Text>
          {g.startAt && left > 0 ? <Text style={{ color: t.primary, fontSize: 18, fontWeight: '700', marginTop: 10 }}>Starting in {left}s</Text> : null}
          {g.startAt && left === 0 ? <Text style={{ color: t.ok, fontWeight: '700', marginTop: 10 }}>Session started. Stay focused.</Text> : null}
          <View style={{ marginTop: 12 }}>
            {g.members.map((m) => (
              <Pressable key={m.id} onPress={() => setViewing(m.me ? 'me' : { id: m.id, fallbackName: m.name })} style={styles.member}>
                <Text style={{ color: t.text, flex: 1, fontWeight: '600' }}>{m.name}{m.me ? ' (you)' : ''}</Text>
                <Text style={{ color: statusColor(m.status), fontWeight: '600', fontSize: 13 }}>{pill(s.live[m.id], now) || m.status}</Text>
              </Pressable>
            ))}
          </View>
          {g.host && !g.startAt ? (
            <Pressable onPress={() => { void startGroup(); }} accessibilityRole="button" style={[styles.cta, { backgroundColor: t.primary }]}><Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>Start for everyone</Text></Pressable>
          ) : null}
          {!g.startAt ? <Text style={{ color: t.muted, fontSize: 12.5, marginTop: 8 }}>Share the code so friends can join. Keep FocusFlow open: everyone's timer starts together.</Text> : null}
          <Pressable onPress={() => { void leaveGroup(); }} style={{ alignItems: 'center', paddingTop: 14 }}><Text style={{ color: t.danger, fontWeight: '600' }}>Leave group</Text></Pressable>
        </View>
      ) : (
        <View style={[styles.box, card]}>
          <Text style={{ color: t.muted, lineHeight: 21 }}>Focus at the same time as your friends. The host starts a room and everyone's timer starts together.</Text>
          <View style={[styles.wrap, { marginTop: 12 }]}>{[25, 50].map((m) => <Chip key={m} label={`${m} min`} selected={gMinutes === m} onPress={() => setGMinutes(m)} />)}</View>
          <Pressable onPress={() => { void createGroup(`${s.name}'s room`, gMinutes); }} accessibilityRole="button" style={[styles.cta, { backgroundColor: t.primary, marginTop: 4 }]}><Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>Create a room</Text></Pressable>
          <View style={[styles.addRow, { marginTop: 14 }]}>
            <TextInput value={gCode} onChangeText={setGCode} autoCapitalize="characters" autoCorrect={false} maxLength={6} placeholder="Room code" placeholderTextColor={t.muted} style={[...input, { flex: 1 }]} />
            <Pressable disabled={gCode.trim().length < 6} onPress={() => { void joinGroup(gCode); setGCode(''); }} accessibilityRole="button" style={[styles.addBtn, { backgroundColor: t.primarySoft, opacity: gCode.trim().length < 6 ? 0.5 : 1 }]}><Text style={{ color: t.primary, fontWeight: '700' }}>Join</Text></Pressable>
          </View>
        </View>
      )}
      {s.error ? <Text style={{ color: t.danger, marginTop: 10 }}>{s.error}</Text> : null}

      <Pressable onPress={confirmLeave} style={{ alignItems: 'center', paddingVertical: 28 }}><Text style={{ color: t.danger, fontWeight: '600' }}>Leave friends and delete my profile</Text></Pressable>
    </FullSheet>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: R.card, padding: 18 },
  label: { fontSize: 12, fontWeight: '600', letterSpacing: 1, marginTop: 24, marginBottom: 10 },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  cta: { height: 52, borderRadius: R.button - 2, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  soft: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 46, borderRadius: 14, marginTop: 14 },
  addRow: { flexDirection: 'row', gap: 10 },
  addBtn: { paddingHorizontal: 20, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 18, padding: 14, marginBottom: 8 },
  small: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  member: { flexDirection: 'row', paddingVertical: 6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
});
