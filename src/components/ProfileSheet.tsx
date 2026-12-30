import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../auth';
import { tierOf } from '../badges';
import { DAILY_CAP_MIN, todayFocusedSec } from '../dailyCap';
import { pill } from '../presence';
import { AVATAR_COLORS, initialsOf, useProfile } from '../profile';
import { doneIds, levelInfo, xpOf } from '../progress';
import { buildCtx } from '../progressStore';
import { fmtMin } from '../report';
import { blockUser, fetchUserProfile, myStats, removeFriend, reportUser, updateSocialProfile, useSocial, type PublicProfile, type Stats } from '../social';
import { code4 } from '../socialCore';
import { useStore } from '../store';
import { R, useTheme } from '../theme';
import Badge from './Badge';
import FullSheet from './FullSheet';

export interface ProfileTarget {
  id?: string;
  k?: string;
  fallbackName?: string;
  fallbackStats?: Stats | null;
}

/**
 * Shows either your own editable FocusFlow profile (when `target` is omitted)
 * or another user's public profile (from Friends, Group Rooms, or Leaderboard).
 */
export default function ProfileSheet({ target, onClose }: { target?: ProfileTarget; onClose: () => void }) {
  const t = useTheme();
  const isMe = !target;
  const auth = useAuth((s) => s.profile);
  const social = useSocial();
  const local = useProfile();
  const sessions = useStore((s) => s.sessions);

  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [bioDraft, setBioDraft] = useState('');
  const [goalDraft, setGoalDraft] = useState('');
  const [colorDraft, setColorDraft] = useState(local.avatarColor);
  const [saving, setSaving] = useState(false);

  const [remote, setRemote] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(!isMe);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (isMe || !target) return;
    let alive = true;
    setLoading(true);
    setErr('');
    fetchUserProfile({ id: target.id, k: target.k })
      .then((p) => { if (alive) setRemote(p); })
      .catch((e) => { if (alive) setErr((e as Error).message || 'Could not load profile.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [isMe, target?.id, target?.k]);

  const myData = useMemo(() => {
    const c = buildCtx();
    const stats = myStats();
    const totalMin = sessions.reduce((a, x) => a + x.minutes, 0);
    const ids = doneIds(c);
    const lv = levelInfo(xpOf(c, ids.length));
    return { stats, totalMin, lv };
  }, [sessions]);

  const displayName = isMe
    ? (local.displayName || social.name || auth?.name || 'Student')
    : (remote?.name || target?.fallbackName || 'FocusFlow User');
  const bio = isMe ? local.bio : (remote?.bio || '');
  const goal = isMe ? local.goal : (remote?.goal || '');
  const avatarColor = isMe ? local.avatarColor : (remote?.avatarColor || t.primary);
  const stats = isMe ? myData.stats : (remote?.stats ?? target?.fallbackStats ?? null);
  const level = stats?.level ?? 1;
  const tier = tierOf(level);
  const livePresence = !isMe && target?.id ? pill(social.live[target.id], Date.now()) : null;

  const startEdit = () => {
    setNameDraft(displayName);
    setBioDraft(local.bio);
    setGoalDraft(local.goal);
    setColorDraft(local.avatarColor);
    setEditing(true);
  };

  const saveEdit = async () => {
    const cleanName = nameDraft.trim().slice(0, 20);
    const cleanBio = bioDraft.trim().slice(0, 140);
    const cleanGoal = goalDraft.trim().slice(0, 40);
    setSaving(true);
    try {
      local.update({ displayName: cleanName || displayName, bio: cleanBio, goal: cleanGoal, avatarColor: colorDraft });
      if (social.joined) {
        await updateSocialProfile({ name: cleanName.length >= 2 ? cleanName : undefined, bio: cleanBio, goal: cleanGoal, avatarColor: colorDraft });
      }
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const card = { backgroundColor: t.card, borderColor: t.border };
  const todayCapMin = Math.floor(todayFocusedSec() / 60);
  const capPct = Math.min(1, todayCapMin / DAILY_CAP_MIN);

  const StatTile = ({ label, value, color }: { label: string; value: string; color?: string }) => (
    <View style={[styles.stat, card]}>
      <Text style={[styles.statVal, { color: color ?? t.text }]}>{value}</Text>
      <Text style={[styles.statLbl, { color: t.muted }]}>{label}</Text>
    </View>
  );

  return (
    <FullSheet title={isMe ? 'My Profile' : displayName} onClose={onClose}>
      {loading && !remote && !target?.fallbackStats ? (
        <ActivityIndicator color={t.primary} style={{ marginTop: 36 }} />
      ) : null}

      <View style={[styles.hero, card]}>
        <View style={[styles.avatar, { backgroundColor: avatarColor }]}>
          <Text style={styles.avatarText}>{initialsOf(displayName)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.name, { color: t.text }]} numberOfLines={1}>{displayName}</Text>
          <View style={styles.tierRow}>
            <Badge svg={tier.svg} size={22} />
            <Text style={{ color: t.muted, fontSize: 13, fontWeight: '600' }}>{tier.title} · Level {level}</Text>
          </View>
          {goal ? (
            <View style={[styles.goalPill, { backgroundColor: t.primarySoft }]}>
              <Ionicons name="flag" size={12} color={t.primary} />
              <Text style={{ color: t.primary, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>{goal}</Text>
            </View>
          ) : null}
          {livePresence ? <Text style={{ color: t.ok, fontSize: 12.5, fontWeight: '700', marginTop: 6 }}>● {livePresence}</Text> : null}
        </View>
        {isMe && !editing ? (
          <Pressable onPress={startEdit} accessibilityRole="button" style={[styles.editBtn, { backgroundColor: t.primarySoft }]}>
            <Ionicons name="create-outline" size={18} color={t.primary} />
          </Pressable>
        ) : null}
      </View>

      {bio && !editing ? (
        <View style={[styles.bioBox, card]}>
          <Text style={{ color: t.text, fontSize: 14.5, lineHeight: 21 }}>{bio}</Text>
        </View>
      ) : null}

      {isMe && editing ? (
        <View style={[styles.editBox, card]}>
          <Text style={[styles.lbl, { color: t.muted }]}>DISPLAY NAME</Text>
          <TextInput value={nameDraft} onChangeText={setNameDraft} maxLength={20} placeholder="Your name" placeholderTextColor={t.muted}
            style={[styles.input, { color: t.text, borderColor: t.border, backgroundColor: t.bg }]} />
          <Text style={[styles.lbl, { color: t.muted }]}>STUDY GOAL / TARGET</Text>
          <TextInput value={goalDraft} onChangeText={setGoalDraft} maxLength={40} placeholder="e.g. JEE Mains 2027, Deep Work" placeholderTextColor={t.muted}
            style={[styles.input, { color: t.text, borderColor: t.border, backgroundColor: t.bg }]} />
          <Text style={[styles.lbl, { color: t.muted }]}>BIO</Text>
          <TextInput value={bioDraft} onChangeText={setBioDraft} maxLength={140} multiline placeholder="A short note about what you're working on" placeholderTextColor={t.muted}
            style={[styles.input, { color: t.text, borderColor: t.border, backgroundColor: t.bg, minHeight: 74, textAlignVertical: 'top' }]} />
          <Text style={[styles.lbl, { color: t.muted }]}>AVATAR COLOR</Text>
          <View style={styles.colors}>
            {AVATAR_COLORS.map((c) => (
              <Pressable key={c} onPress={() => setColorDraft(c)} style={[styles.swatch, { backgroundColor: c, borderWidth: colorDraft === c ? 3 : 0, borderColor: t.text }]} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
            <Pressable onPress={() => setEditing(false)} style={[styles.btn, { flex: 1, borderWidth: 1, borderColor: t.border }]}>
              <Text style={{ color: t.muted, fontWeight: '700' }}>Cancel</Text>
            </Pressable>
            <Pressable disabled={saving} onPress={() => { void saveEdit(); }} style={[styles.btn, { flex: 1, backgroundColor: t.primary, opacity: saving ? 0.6 : 1 }]}>
              <Text style={{ color: t.onPrimary, fontWeight: '700' }}>{saving ? 'Saving…' : 'Save Profile'}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {stats ? (
        <View style={styles.grid}>
          <StatTile label="Today" value={fmtMin(stats.todayMin)} color={t.primary} />
          <StatTile label="This Week" value={fmtMin(stats.weekMin)} />
          <StatTile label="Streak" value={`${stats.streak}d`} color={t.warn} />
          <StatTile label={isMe ? 'All-Time' : 'Trees'} value={isMe ? fmtMin(myData.totalMin) : String(stats.trees)} color={t.ok} />
        </View>
      ) : null}

      {isMe ? (
        <View style={[styles.capBox, card]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ color: t.text, fontWeight: '700', fontSize: 14 }}>Daily Wellness Cap (14h max)</Text>
            <Text style={{ color: capPct >= 0.85 ? t.warn : t.primary, fontWeight: '700', fontSize: 13 }}>{fmtMin(todayCapMin)} / 14h</Text>
          </View>
          <View style={[styles.track, { backgroundColor: t.border }]}>
            <View style={[styles.fill, { width: `${Math.round(capPct * 100)}%`, backgroundColor: capPct >= 0.85 ? t.warn : t.primary }]} />
          </View>
          <Text style={{ color: t.muted, fontSize: 12, marginTop: 8 }}>14h focus + 8h sleep + 2h rest. App locks until midnight once reached.</Text>
        </View>
      ) : null}

      {stats?.days && stats.days.length === 30 ? (
        <View style={[styles.capBox, card]}>
          <Text style={{ color: t.muted, fontSize: 11.5, fontWeight: '700', letterSpacing: 1, marginBottom: 10 }}>LAST 30 DAYS ACTIVITY</Text>
          <View style={styles.dots}>
            {stats.days.split('').map((d, idx) => (
              <View key={idx} style={[styles.dot, { backgroundColor: d === '1' ? t.primary : t.border }]} />
            ))}
          </View>
        </View>
      ) : null}

      {isMe && social.joined && social.code ? (
        <Pressable onPress={() => { void Share.share({ message: `Check out my FocusFlow profile! Add me with code: ${code4(social.code)}` }); }}
          style={[styles.btn, { backgroundColor: t.primarySoft, marginTop: 14 }]}>
          <Ionicons name="share-outline" size={18} color={t.primary} />
          <Text style={{ color: t.primary, fontWeight: '700', marginLeft: 8 }}>Share Friend Code ({code4(social.code)})</Text>
        </Pressable>
      ) : null}

      {!isMe && err && !remote ? <Text style={{ color: t.muted, fontSize: 13, marginTop: 12 }}>{err}</Text> : null}

      {!isMe && target?.id && remote?.isFriend ? (
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          <Pressable onPress={() => Alert.alert('Remove friend?', `Remove ${displayName} from your friends?`, [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Remove', style: 'destructive', onPress: () => { void removeFriend(target.id!).then(onClose); } },
          ])} style={[styles.btn, { flex: 1, borderWidth: 1, borderColor: t.border }]}>
            <Text style={{ color: t.muted, fontWeight: '700' }}>Remove</Text>
          </Pressable>
          <Pressable onPress={() => Alert.alert('Block or Report', displayName, [
            { text: 'Block', style: 'destructive', onPress: () => { void blockUser(target.id!).then(onClose); } },
            { text: 'Report', onPress: () => { void reportUser(target.id!).then(onClose); } },
            { text: 'Cancel', style: 'cancel' },
          ])} style={[styles.btn, { flex: 1, borderWidth: 1, borderColor: t.danger }]}>
            <Text style={{ color: t.danger, fontWeight: '700' }}>Block / Report</Text>
          </Pressable>
        </View>
      ) : null}
    </FullSheet>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1, borderRadius: R.card, padding: 16 },
  avatar: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  name: { fontSize: 20, fontWeight: '800' },
  tierRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  goalPill: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: R.pill, marginTop: 6 },
  editBtn: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  bioBox: { borderWidth: 1, borderRadius: 16, padding: 14, marginTop: 10 },
  editBox: { borderWidth: 1, borderRadius: R.card, padding: 16, marginTop: 12 },
  lbl: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginTop: 12, marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  colors: { flexDirection: 'row', gap: 10, marginTop: 4 },
  swatch: { width: 30, height: 30, borderRadius: 15 },
  btn: { height: 46, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 },
  stat: { width: '48%', borderWidth: 1, borderRadius: 16, padding: 14 },
  statVal: { fontSize: 22, fontWeight: '800' },
  statLbl: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  capBox: { borderWidth: 1, borderRadius: 16, padding: 14, marginTop: 12 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  dots: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dot: { width: 14, height: 14, borderRadius: 4 },
});
