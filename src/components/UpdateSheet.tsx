import { releaseType } from '../version';
import React from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useT, type Key } from '../i18n';
import { useSettings } from '../settings';
import { R, useTheme } from '../theme';
import { cancelDownload, checkForUpdate, downloadUpdate, fmtBytes, installUpdate, useUpdate } from '../updates';
import FullSheet from './FullSheet';

const fill = (s: string, v: Record<string, string>) => Object.entries(v).reduce((a, [k, x]) => a.replace(`{${k}}`, x), s);

/** Shows the installed version, the newest one, the size of the download, and the buttons to download and install. */
export default function UpdateSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const tr = useT();
  const u = useUpdate();
  const auto = useSettings((s) => s.autoUpdate);
  const setSetting = useSettings((s) => s.set);
  const pct = u.total ? Math.min(100, Math.round((u.done / u.total) * 100)) : 0;
  const stage = u.stage === 'patch' ? tr('upd.stage.patch') : u.stage === 'check' ? tr('upd.stage.check') : tr('upd.stage.full');
  const card = { backgroundColor: t.card, borderColor: t.border };
  const l = u.latest;
  const full = l ? fmtBytes(l.apk.size) : '';
  const small = u.patch ? fmtBytes(u.patch.size) : '';
  const Btn = ({ label, onPress, primary, icon }: { label: string; onPress: () => void; primary?: boolean; icon?: React.ComponentProps<typeof Ionicons>['name'] }) => (
    <Pressable onPress={onPress} accessibilityRole="button" style={[styles.btn, { backgroundColor: primary ? t.primary : t.primarySoft }]}>
      {icon ? <Ionicons name={icon} size={20} color={primary ? t.onPrimary : t.primary} /> : null}
      <Text style={{ color: primary ? t.onPrimary : t.primary, fontWeight: '700', fontSize: 16 }}>{label}</Text>
    </Pressable>
  );

  return (
    <FullSheet title={tr('upd.title')} onClose={onClose}>
      <View style={[styles.box, card]}>
        <Text style={{ color: t.muted, fontSize: 12, fontWeight: '600', letterSpacing: 1 }}>{fill(tr('upd.version'), { v: u.installed?.versionName ?? '' }).toUpperCase()}</Text>

        {u.status === 'checking' ? <Text style={[styles.big, { color: t.text }]}>{tr('upd.checking')}</Text> : null}
        {u.status === 'uptodate' || u.status === 'idle' ? <Text style={[styles.big, { color: t.text }]}>{tr('upd.uptodate')}</Text> : null}

        {l && (u.status === 'available' || u.status === 'downloading') ? (
          <>
            <Text style={{ color: t.primary, fontWeight: '700', marginTop: 10 }}>{tr(`upd.type.${releaseType(u.installed?.versionName ?? l.version, l.version)}`)}</Text>
            <Text style={[styles.big, { color: t.text }]}>{fill(tr('upd.available'), { v: l.version })}</Text>
            <Text style={{ color: t.primary, fontWeight: '600', marginTop: 6 }}>{u.patch ? fill(tr('upd.sizePatch'), { a: small, b: full }) : fill(tr('upd.sizeFull'), { b: full })}</Text>
            {u.patchNote ? <Text style={{ color: t.muted, marginTop: 6, fontSize: 13, lineHeight: 18 }}>{tr(`upd.note.${u.patchNote}`)}</Text> : null}
          </>
        ) : null}
        {l && (u.status === 'ready' || u.status === 'installing') ? (
          <>
            <Text style={[styles.big, { color: t.text }]}>{fill(tr('upd.ready'), { v: l.version })}</Text>
            {u.downloaded > 0 ? (
              <Text style={{ color: t.muted, marginTop: 6 }}>
                {u.usedPatch ? fill(tr('upd.saved'), { a: fmtBytes(Math.max(0, l.apk.size - u.downloaded)), b: fmtBytes(u.downloaded) }) : fill(tr('upd.fullUsed'), { b: fmtBytes(u.downloaded) })}
              </Text>
            ) : null}
          </>
        ) : null}

        {u.status === 'downloading' ? (
          <View style={{ marginTop: 14 }}>
            <View style={[styles.track, { backgroundColor: t.primarySoft }]}><View style={{ width: `${Math.max(3, pct)}%`, height: '100%', backgroundColor: t.primary, borderRadius: 5 }} /></View>
            <View style={styles.between}>
              <Text style={{ color: t.muted, fontSize: 13 }}>{stage}</Text>
              <Text style={{ color: t.muted, fontSize: 13 }}>{u.total ? `${fmtBytes(u.done)} / ${fmtBytes(u.total)}` : ''}</Text>
            </View>
          </View>
        ) : null}

        {u.message ? <Text style={{ color: u.status === 'error' ? t.danger : t.warn, marginTop: 12, lineHeight: 20 }}>{u.message}</Text> : null}
        <Text style={{ color: t.muted, fontSize: 12.5, marginTop: 12 }}>{tr('upd.keep')}</Text>
      </View>

      {u.needsPermission ? (
        <View style={[styles.box, card, { marginTop: 12, borderColor: t.primary }]}>
          <Text style={{ color: t.text, fontWeight: '700', fontSize: 16 }}>{tr('upd.permission')}</Text>
          <Text style={{ color: t.muted, marginTop: 6, lineHeight: 20 }}>{tr('upd.permissionD')}</Text>
        </View>
      ) : null}

      <View style={{ gap: 10, marginTop: 16 }}>
        {u.status === 'available' ? <Btn primary icon="download-outline" label={tr('upd.download')} onPress={() => { void downloadUpdate(); }} /> : null}
        {u.status === 'downloading' ? <Btn label={tr('upd.cancel')} onPress={cancelDownload} /> : null}
        {u.status === 'ready' ? <Btn primary icon="arrow-up-circle-outline" label={u.needsPermission ? tr('upd.permission') : tr('upd.install')} onPress={() => { void installUpdate(); }} /> : null}
        {u.status === 'installing' ? <Btn label={tr('upd.installing')} onPress={() => {}} /> : null}
        {u.status === 'idle' || u.status === 'uptodate' || u.status === 'error' ? <Btn icon="refresh-outline" label={tr('upd.check')} onPress={() => { void checkForUpdate({ manual: true }); }} /> : null}
      </View>

      {l?.notes && u.status !== 'uptodate' ? (
        <View style={[styles.box, card, { marginTop: 16 }]}>
          <Text style={{ color: t.muted, fontSize: 12, fontWeight: '600', letterSpacing: 1, marginBottom: 6 }}>{tr('upd.notes').toUpperCase()}</Text>
          <Text style={{ color: t.text, lineHeight: 21 }}>{l.notes}</Text>
        </View>
      ) : null}

      <View style={[styles.row, card, { marginTop: 16 }]}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={{ color: t.text, fontWeight: '600', fontSize: 15.5 }}>{tr('upd.auto')}</Text>
          <Text style={{ color: t.muted, fontSize: 12.5, marginTop: 2 }}>{tr('upd.autoD')}</Text>
        </View>
        <Switch value={auto} onValueChange={(v) => setSetting({ autoUpdate: v })} trackColor={{ true: t.primary }} />
      </View>
    </FullSheet>
  );
}

/** A short card on Home when an update is available, downloading or ready. */
export function UpdateBanner({ onPress }: { onPress: () => void }) {
  const t = useTheme();
  const tr = useT();
  const u = useUpdate();
  if (!['available', 'downloading', 'ready', 'installing'].includes(u.status) || !u.latest) return null;
  const key: Key = u.status === 'ready' || u.status === 'installing' ? 'upd.banner.ready' : u.status === 'downloading' ? 'upd.banner.downloading' : 'upd.banner.available';
  const pct = u.total ? Math.round((u.done / u.total) * 100) : 0;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[styles.banner, { backgroundColor: t.primarySoft, borderColor: t.primary }]}>
      <Ionicons name={u.status === 'ready' ? 'arrow-up-circle' : 'cloud-download-outline'} size={26} color={t.primary} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.text, fontWeight: '700' }}>{tr(key)} · {u.latest.version}</Text>
        <Text style={{ color: t.muted, fontSize: 12.5, marginTop: 1 }}>{u.status === 'downloading' ? `${pct}%` : u.patch ? fill(tr('upd.sizePatch'), { a: fmtBytes(u.patch.size), b: fmtBytes(u.latest.apk.size) }) : fmtBytes(u.latest.apk.size)}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={t.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: R.card, padding: 18 },
  big: { fontSize: 21, fontWeight: '700', letterSpacing: -0.3, marginTop: 6 },
  track: { height: 10, borderRadius: 5, overflow: 'hidden', marginBottom: 8 },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  btn: { height: 54, borderRadius: R.button, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: R.card, padding: 14 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: R.card, padding: 14, marginBottom: 12 },
});
