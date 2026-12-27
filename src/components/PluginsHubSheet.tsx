import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { FocusGuard } from '../../modules/focus-guard';
import { useT } from '../i18n';
import { apkActions, appActions, builtinOn, downloadActions, type Action, type BuiltinId } from '../plugins/actions';
import { fetchReleases, installPlugin, usePlugins } from '../plugins/bridge';
import { downloadAll, fetchFiles, removeDownloads, useDownloads, type Kind, type PackFile } from '../plugins/downloads';
import { PLUGINS, type PluginInfo, type PluginRelease } from '../plugins/registry';
import { setBuiltin } from '../plugins/useBuiltin';
import { useSettings, type Modules } from '../settings';
import { useShield } from '../shield';
import { useStudy } from '../study';
import { R, useTheme } from '../theme';
import { focusActive, useTimer } from '../timer';
import { useUi } from '../ui';
import { fmtBytes } from '../updates';
import { compareSemver } from '../version';
import FullSheet from './FullSheet';
import PluginIcon from './PluginIcon';

const MODULES: [keyof Modules, 'exam.title' | 'hub.cards'][] = [['exams', 'exam.title'], ['cards', 'hub.cards']];
const LABELS = { add: 'hub.add', open: 'hub.open', setup: 'hub.setup', download: 'hub.download', install: 'hub.install', update: 'hub.update', remove: 'hub.remove' } as const;

/** Turn features on and off, download languages and sounds, and (Full only) manage the two companion apps. */
export default function PluginsHubSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const tr = useT();
  const apks = usePlugins();
  const chosen = useSettings((s) => s.builtins);
  const timersInUse = useShield((s) => s.appTimers.length > 0);
  const wallpaperInUse = useStudy((s) => !!s.wallpaper);
  const on = (id: BuiltinId) => builtinOn(id, chosen, { timers: timersInUse, wallpaper: wallpaperInUse });
  const have = useDownloads();
  const modules = useSettings((s) => s.modules);
  const setSettings = useSettings((s) => s.set);
  const openPage = useUi((s) => s.openPage);
  const [releases, setReleases] = useState<PluginRelease[]>([]);
  const [files, setFiles] = useState<PackFile[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  // Removing a blocker in the middle of a strict session would be a way around it.
  const strict = useShield((s) => s.strict);
  const timer = useTimer();
  const locked = strict && focusActive(timer);
  const core = FocusGuard.updateInfo()?.versionName ?? '0';
  const hasApks = PLUGINS.some((p) => p.kind === 'apk');

  useEffect(() => {
    fetchFiles().then(setFiles).catch((e) => setError((e as Error).message));
    if (hasApks) fetchReleases().then(setReleases).catch((e) => setError((e as Error).message));
  }, []);

  const run = async (id: string, job: () => Promise<unknown>) => {
    setBusy(id); setError('');
    try { await job(); } catch (e) { setError((e as Error).message); }
    finally { setBusy(null); }
  };

  const pin = () => { if (!FocusGuard.pinWidget()) Alert.alert(tr('hub.widgetTitle'), tr('hub.widgetHelp')); };

  const builtin = (id: BuiltinId, a: Action) => {
    if (a === 'remove') {
      setBuiltin(id, false);
      if (id === 'wallpaper') { FocusGuard.clearCountdownWallpaper(); useStudy.getState().setWallpaper(null); }
      return;
    }
    if (a === 'add') setBuiltin(id, true);
    if (id === 'widget') pin();
    else if (a === 'open') openPage(id);
  };

  const row = (p: PluginInfo) => {
    let actions: Action[];
    let detail = '';
    let press: (a: Action) => void;
    if (p.kind === 'app') {
      const id = p.id as BuiltinId;
      actions = appActions(on(id));
      press = (a) => builtin(id, a);
    } else if (p.kind === 'download') {
      const kind = p.id as Kind;
      const mine = files.filter((f) => f.kind === kind);
      actions = downloadActions(have[kind].length, mine.length);
      const size = mine.reduce((a, f) => a + f.size, 0);
      detail = `${have[kind].length} / ${mine.length || '–'}${size ? ` · ${fmtBytes(size)}` : ''}`;
      press = (a) => { if (a === 'download') void run(p.id, () => downloadAll(kind)); else removeDownloads(kind); };
    } else {
      const s = apks[p.id as 'shield' | 'reels' | 'quiet'];
      const r = releases.find((x) => x.id === p.id);
      const usable = !!r && compareSemver(r.minCoreVersion, core) <= 0;
      actions = apkActions(!!s?.installed, !!s?.trusted, usable, !!r && !!s?.installed && compareSemver(r.version, s.versionName) > 0);
      detail = !s?.installed ? `${tr('hub.notInstalled')}${r ? ` · ${fmtBytes(r.size)}` : ''}` : !s.trusted ? tr('hub.untrusted') : s.ready ? tr('hub.ready') : tr('hub.needSetup');
      press = (a) => {
        if (a === 'setup') FocusGuard.openPlugin(p.packageName!);
        else if (a === 'remove') FocusGuard.uninstallPlugin(p.packageName!);
        else if (!FocusGuard.canInstallPackages()) FocusGuard.openInstallSettings();
        else void run(p.id, () => installPlugin(r!));
      };
    }
    // Widget "open" is the pin button.
    const label = (a: Action) => (p.id === 'widget' && a === 'open' ? tr('hub.widgetAdd') : tr(LABELS[a]));
    return (
      <View key={p.id} style={[styles.card, { backgroundColor: t.card, borderColor: t.border }]}>
        <View style={styles.head}>
          <PluginIcon id={p.id} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.text, fontSize: 16.5, fontWeight: '700' }}>{p.name}</Text>
            <Text style={{ color: t.muted, marginTop: 2, lineHeight: 18, fontSize: 13 }}>{tr(`hub.${p.id}`)}</Text>
            {detail ? <Text style={{ color: t.muted, marginTop: 4, fontSize: 12.5 }}>{detail}</Text> : null}
          </View>
        </View>
        <View style={styles.buttons}>
          {busy === p.id ? <ActivityIndicator color={t.primary} /> : actions.map((a) => {
            const primary = a !== 'remove';
            const disabled = !!busy || (a === 'remove' && locked && (p.kind === 'apk' || p.id === 'timelock' || p.id === 'focusmodes'));
            return (
              <Pressable key={a} onPress={() => press(a)} disabled={disabled} accessibilityRole="button"
                style={[styles.btn, { backgroundColor: primary ? t.primary : t.primarySoft, opacity: disabled ? 0.5 : 1 }]}>
                <Text style={{ color: primary ? t.onPrimary : t.primary, fontWeight: '700' }}>{label(a)}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  };

  const heading = (text: string) => <Text style={[styles.heading, { color: t.muted }]}>{text}</Text>;

  return (
    <FullSheet title={tr('hub.title')} onClose={onClose}>
      {heading(tr('hub.modules'))}
      {MODULES.map(([key, name]) => (
        <View key={key} style={styles.module}>
          <Text style={{ color: t.text, flex: 1, fontSize: 15.5 }}>{tr(name)}</Text>
          <Switch value={modules[key]} onValueChange={(v) => setSettings({ modules: { ...modules, [key]: v } })} trackColor={{ true: t.primary }} />
        </View>
      ))}
      {heading(tr('hub.features'))}
      {PLUGINS.filter((p) => p.kind === 'app').map(row)}
      {heading(tr('hub.downloads'))}
      {PLUGINS.filter((p) => p.kind === 'download').map(row)}
      {hasApks ? (
        <>
          {heading(tr('hub.companions'))}
          {PLUGINS.filter((p) => p.kind === 'apk').map(row)}
          <Text style={{ color: t.muted, marginTop: 12, lineHeight: 19, fontSize: 12.5 }}>{tr('hub.blocked')}</Text>
        </>
      ) : null}
      {error ? <Text style={{ color: t.danger, marginTop: 12 }}>{error}</Text> : null}
    </FullSheet>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 12, fontWeight: '600', letterSpacing: 1, marginTop: 18, textTransform: 'uppercase' },
  module: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  card: { borderWidth: 1, borderRadius: R.card, padding: 14, marginTop: 10 },
  head: { flexDirection: 'row', gap: 14 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 10, marginTop: 10 },
  btn: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 14 },
});
