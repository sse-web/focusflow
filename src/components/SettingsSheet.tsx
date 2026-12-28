import PluginSlot from './PluginSlot';
import { isFull } from '../edition';
import React, { useEffect, useState } from 'react';
import { Alert, AppState, Pressable, Share, StyleSheet, Switch, Text, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { FocusGuard } from '../../modules/focus-guard';
import { ensurePermission } from '../notifications';
import { authConfigured, useAuth } from '../auth';
import { deleteCloudData, disableSync, enableSync, syncNow, useSync } from '../sync';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { LANGUAGES, useT } from '../i18n';
import LanguageSheet from './LanguageSheet';
import UpdateSheet from './UpdateSheet';
import { useUpdate } from '../updates';
import { useSettings } from '../settings';
import { useStore } from '../store';
import { R, useTheme } from '../theme';
import BatteryGuide from './BatteryGuide';
import FullSheet from './FullSheet';
import PrivacySheet from './PrivacySheet';
import Segmented from './Segmented';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export default function SettingsSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const tr = useT();
  const st = useSettings();
  const [page, setPage] = useState<'battery' | 'privacy' | 'language' | 'updates' | null>(null);
  const [dndOk, setDndOk] = useState(FocusGuard.hasDndAccess());
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') setDndOk(FocusGuard.hasDndAccess()); });
    return () => sub.remove();
  }, []);

  const profile = useAuth((s) => s.profile);
  const upd = useUpdate();
  const sync = useSync();
  const syncText = sync.status === 'syncing' ? 'Syncing…' : sync.status === 'error' ? (sync.error ?? 'Could not sync.')
    : sync.lastSyncAt ? `Synced ${Math.max(0, Math.round((Date.now() - sync.lastSyncAt) / 60000)) < 1 ? 'just now' : `${Math.round((Date.now() - sync.lastSyncAt) / 60000)} min ago`}` : 'Not synced yet';
  const confirmDelete = () => Alert.alert('Delete cloud data?', 'This removes your backup from the server and turns sync off. The data on this phone stays.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => { void deleteCloudData().then((err) => { if (err) Alert.alert('Could not delete', err); }); } },
  ]);

  const pad = (n: number) => String(n).padStart(2, '0');
  const pickTime = () => DateTimePickerAndroid.open({
    value: new Date(2000, 0, 1, st.reminderH, st.reminderM), mode: 'time', is24Hour: false,
    onChange: (e, d) => { if (e.type === 'set' && d) st.set({ reminderH: d.getHours(), reminderM: d.getMinutes() }); },
  });
  const toggleReminder = (v: boolean) => { if (v) void ensurePermission(); st.set({ reminderOn: v }); };
  const toggleReport = (v: boolean) => { if (v) void ensurePermission(); st.set({ reportOn: v }); };
  const toggleSaver = (v: boolean) => { if (v) void ensurePermission(); st.set({ saverOn: v }); };
  const toggleDnd = (v: boolean) => { if (v && !FocusGuard.hasDndAccess()) FocusGuard.openDndSettings(); st.set({ dnd: v }); };

  const exportData = async () => {
    const { tasks, sessions, tags } = useStore.getState();
    const message = JSON.stringify({ app: 'FocusFlow', exportedAt: new Date().toISOString(), tasks, sessions, tags }, null, 2);
    try { await Share.share({ title: 'FocusFlow export', message }); } catch { /* the user closed the share sheet */ }
  };

  const Label = ({ text }: { text: string }) => <Text style={[styles.label, { color: t.muted }]}>{text.toUpperCase()}</Text>;
  const card = { backgroundColor: t.card, borderColor: t.border };
  const Row = ({ icon, title, desc, onPress, right, last }: { icon: IconName; title: string; desc?: string; onPress?: () => void; right?: React.ReactNode; last?: boolean }) => (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined}
      style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.border }]}>
      <View style={[styles.icon, { backgroundColor: t.primarySoft }]}><Ionicons name={icon} size={18} color={t.primary} /></View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.text, fontSize: 15.5, fontWeight: '600' }}>{title}</Text>
        {desc ? <Text style={{ color: t.muted, fontSize: 12.5, marginTop: 2 }}>{desc}</Text> : null}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={t.muted} /> : null)}
    </Pressable>
  );

  return (
    <FullSheet title={tr('set.title')} onClose={onClose}>
      <Label text={tr('set.appearance')} />
      <Segmented
        items={[{ key: 'system', label: tr('set.system') }, { key: 'light', label: tr('set.light') }, { key: 'dark', label: tr('set.dark') }]}
        value={st.themeMode} onChange={(m) => st.set({ themeMode: m })}
      />
      <View style={[styles.group, card, { marginTop: 10 }]}>
        <Row last icon="sparkles-outline" title="New Bento UI (Beta)" desc="Obsidian & Indigo theme, 2-column Bento grid, and searchable plugin list."
          right={<Switch value={st.betaUi} onValueChange={(v) => { onClose(); st.set({ betaUi: v }); }} trackColor={{ true: t.primary }} />} />
      </View>

      <Label text={tr('set.language')} />
      <View style={[styles.group, card]}>
        <Row last icon="language-outline" title={LANGUAGES.find((l) => l.code === st.lang)?.name ?? 'English'} desc={tr('set.langChoose')} onPress={() => setPage('language')} />
      </View>

      <Label text={tr('set.alerts')} />
      <View style={[styles.group, card]}>
        <Row icon="volume-high-outline" title={tr('set.sound')} desc={tr('set.soundDesc')}
          right={<Switch value={st.sound} onValueChange={(v) => st.set({ sound: v })} trackColor={{ true: t.primary }} />} />
        <Row last icon="phone-portrait-outline" title={tr('set.vibrate')} desc={tr('set.vibrateDesc')}
          right={<Switch value={st.vibrate} onValueChange={(v) => st.set({ vibrate: v })} trackColor={{ true: t.primary }} />} />
      </View>

      <Label text={tr('set.reminders')} />
      <View style={[styles.group, card]}>
        <Row icon="alarm-outline" title={tr('set.daily')} desc={tr('set.dailyDesc')}
          right={<Switch value={st.reminderOn} onValueChange={toggleReminder} trackColor={{ true: t.primary }} />} />
        {st.reminderOn ? (
          <Row icon="time-outline" title={tr('set.time')} onPress={pickTime}
            right={<Text style={{ color: t.primary, fontWeight: '700' }}>{`${st.reminderH % 12 || 12}:${pad(st.reminderM)} ${st.reminderH < 12 ? 'AM' : 'PM'}`}</Text>} />
        ) : null}
        <Row icon="flame-outline" title={tr('set.saver')} desc={tr('set.saverDesc')}
          right={<Switch value={st.saverOn} onValueChange={toggleSaver} trackColor={{ true: t.primary }} />} />
        <Row last icon="stats-chart-outline" title={tr('set.report')} desc={tr('set.reportDesc')}
          right={<Switch value={st.reportOn} onValueChange={toggleReport} trackColor={{ true: t.primary }} />} />
      </View>

      <Label text={tr('set.focusmode')} />
      <View style={[styles.group, card]}>
        <Row last icon="moon-outline" title={tr('set.dnd')} desc={st.dnd && !dndOk ? tr('set.dndNeed') : tr('set.dndDesc')}
          onPress={st.dnd && !dndOk ? () => FocusGuard.openDndSettings() : undefined}
          right={<Switch value={st.dnd} onValueChange={toggleDnd} trackColor={{ true: t.primary }} />} />
      </View>

      {authConfigured ? (
        <>
          <Label text="Cloud sync" />
          <View style={[styles.group, card]}>
            {!profile ? (
              <Row last icon="cloud-offline-outline" title="Sign in to back up your data" desc="Use the account button on the Home screen. Sync is optional and off until you turn it on." />
            ) : (
              <>
                <Row icon="cloud-upload-outline" title="Back up and sync" desc="Tasks, notes, flashcards, sessions, exams, goals and preferences. Shield rules stay on this phone."
                  right={<Switch value={sync.enabled} onValueChange={(v) => (v ? enableSync() : disableSync())} trackColor={{ true: t.primary }} />} />
                {sync.enabled ? <Row icon="sync-outline" title="Sync now" desc={syncText} onPress={() => { void syncNow(); }} /> : null}
                <Row last icon="trash-outline" title="Delete cloud data" desc="Removes your backup from the server." onPress={confirmDelete} />
              </>
            )}
          </View>
        </>
      ) : null}

      <Label text={tr('set.data')} />
      <View style={[styles.group, card]}>
        <Row last icon="share-outline" title={tr('set.export')} desc={tr('set.exportDesc')} onPress={exportData} />
      </View>

      <Label text={tr('set.help')} />
      <View style={[styles.group, card]}>
        <Row icon="cloud-download-outline" title={tr('upd.title')} desc={upd.latest && ['available', 'downloading', 'ready'].includes(upd.status) ? `${tr('upd.banner.available')}: ${upd.latest.version}` : `${tr('upd.version').replace('{v}', upd.installed?.versionName ?? Constants.expoConfig?.version ?? '')} · ${isFull ? 'Full' : 'Lite'}`} onPress={() => setPage('updates')} />
        <Row icon="battery-charging-outline" title={tr('set.battery')} desc={tr('set.batteryDesc')} onPress={() => setPage('battery')} />
        <Row icon="document-text-outline" title={tr('set.privacy')} onPress={() => setPage('privacy')} />
        <Row icon="play-circle-outline" title={tr('set.replay')} onPress={() => { st.set({ onboarded: false }); onClose(); }} />
        <Row last icon="information-circle-outline" title={tr('set.version')} right={<Text style={{ color: t.muted }}>{Constants.expoConfig?.version ?? '1.0.0'}</Text>} />
      </View>

      {page === 'battery' ? <BatteryGuide onClose={() => setPage(null)} /> : null}
      {page === 'privacy' ? <PrivacySheet onClose={() => setPage(null)} /> : null}
      {page === 'language' ? <LanguageSheet onClose={() => setPage(null)} /> : null}
      {page === 'updates' ? <UpdateSheet onClose={() => setPage(null)} /> : null}
      <PluginSlot name="settings.rows" />
    </FullSheet>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 12, fontWeight: '600', letterSpacing: 1, marginTop: 24, marginBottom: 10 },
  group: { borderWidth: 1, borderRadius: R.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  icon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
