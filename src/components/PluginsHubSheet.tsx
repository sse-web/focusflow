import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FocusGuard } from '../../modules/focus-guard';
import { useT } from '../i18n';
import { apkActions, appActions, downloadActions, type Action, type BuiltinId } from '../plugins/actions';
import { fetchReleases, installPlugin, usePlugins } from '../plugins/bridge';
import { downloadAll, fetchFiles, removeDownloads, useDownloads, type Kind, type PackFile } from '../plugins/downloads';
import { useEnabled } from '../plugins/enabled';
import type { PluginCategory, PluginExtension } from '../plugins/engine';
import { byId, PLUGINS, type PluginInfo, type PluginRelease } from '../plugins/registry';
import { setBuiltin } from '../plugins/useBuiltin';
import { useSettings, type Modules } from '../settings';
import { useShield } from '../shield';
import { useStudy } from '../study';
import { R, useTheme } from '../theme';
import { focusActive, useTimer } from '../timer';
import { useUi } from '../ui';
import { fmtBytes } from '../updates';
import { compareSemver } from '../version';
import ExtensionConfigSheet from './ExtensionConfigSheet';
import FullSheet from './FullSheet';
import PluginIcon from './PluginIcon';

const MODULES: [keyof Modules, 'exam.title' | 'hub.cards'][] = [['exams', 'exam.title'], ['cards', 'hub.cards']];
const LABELS = { add: 'hub.add', open: 'hub.open', setup: 'hub.setup', download: 'hub.download', install: 'hub.install', update: 'hub.update', remove: 'hub.remove' } as const;
const CATS: ('all' | PluginCategory)[] = ['all', 'focus', 'study', 'system'];

/** Manage plugins, downloads, companion APKs, and per-extension options. Supports Classic (main) and Bento (beta) UI. */
export default function PluginsHubSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const tr = useT();
  const apks = usePlugins();
  const enabled = useEnabled();
  const on = (id: BuiltinId) => enabled(byId(id)!);
  const have = useDownloads();
  const modules = useSettings((s) => s.modules);
  const betaUi = useSettings((s) => s.betaUi);
  const setSettings = useSettings((s) => s.set);
  const openPage = useUi((s) => s.openPage);
  const [releases, setReleases] = useState<PluginRelease[]>([]);
  const [files, setFiles] = useState<PackFile[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<'all' | PluginCategory>('all');
  const [configExt, setConfigExt] = useState<PluginExtension | null>(null);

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

  const resolvePlugin = (p: PluginInfo) => {
    let actions: Action[];
    let detail = '';
    let stateText = '';
    let ready = false;
    let press: (a: Action) => void;

    if (p.kind === 'app') {
      const id = p.id as BuiltinId;
      const active = on(id);
      actions = appActions(active);
      stateText = active ? tr('hub.ready') : '';
      ready = active;
      press = (a) => builtin(id, a);
    } else if (p.kind === 'download') {
      const kind = p.id as Kind;
      const mine = files.filter((f) => f.kind === kind);
      actions = downloadActions(have[kind].length, mine.length);
      const size = mine.reduce((a, f) => a + f.size, 0);
      detail = `${have[kind].length} / ${mine.length || '–'}${size ? ` · ${fmtBytes(size)}` : ''}`;
      stateText = have[kind].length ? `${have[kind].length} / ${mine.length || have[kind].length}` : '';
      ready = have[kind].length > 0;
      press = (a) => { if (a === 'download') void run(p.id, () => downloadAll(kind)); else removeDownloads(kind); };
    } else {
      const s = apks[p.id as 'shield' | 'reels' | 'quiet'];
      const r = releases.find((x) => x.id === p.id);
      const usable = !!r && compareSemver(r.minCoreVersion, core) <= 0;
      actions = apkActions(!!s?.installed, !!s?.trusted, usable, !!r && !!s?.installed && compareSemver(r.version, s.versionName) > 0);
      detail = !s?.installed ? `${tr('hub.notInstalled')}${r ? ` · ${fmtBytes(r.size)}` : ''}` : !s.trusted ? tr('hub.untrusted') : s.ready ? tr('hub.ready') : tr('hub.needSetup');
      stateText = !s?.installed ? '' : !s.trusted ? tr('hub.untrusted') : s.ready ? tr('hub.ready') : tr('hub.needSetup');
      ready = !!s?.ready;
      press = (a) => {
        if (a === 'setup') FocusGuard.openPlugin(p.packageName!);
        else if (a === 'remove') FocusGuard.uninstallPlugin(p.packageName!);
        else if (!FocusGuard.canInstallPackages()) FocusGuard.openInstallSettings();
        else void run(p.id, () => installPlugin(r!));
      };
    }

    const label = (a: Action) => (p.id === 'widget' && a === 'open' ? tr('hub.widgetAdd') : tr(LABELS[a]));
    return { actions, detail, stateText, ready, press, label };
  };

  const classicRow = (p: PluginInfo) => {
    const { actions, detail, press, label } = resolvePlugin(p);
    const hasOpts = (p.optionsSchema?.length ?? 0) > 0;
    return (
      <View key={p.id} style={[styles.card, { backgroundColor: t.card, borderColor: t.border }]}>
        <View style={styles.head}>
          <PluginIcon id={p.id} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.text, fontSize: 16.5, fontWeight: '700' }}>{p.name}</Text>
            <Text style={{ color: t.muted, marginTop: 2, lineHeight: 18, fontSize: 13 }}>{tr(`hub.${p.id}` as const)}</Text>
            {detail ? <Text style={{ color: t.muted, marginTop: 4, fontSize: 12.5 }}>{detail}</Text> : null}
          </View>
          {hasOpts ? (
            <Pressable onPress={() => setConfigExt(p)} accessibilityLabel={`Configure ${p.name}`} style={[styles.gear, { backgroundColor: t.primarySoft }]}>
              <Ionicons name="settings-outline" size={17} color={t.primary} />
            </Pressable>
          ) : null}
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

  const betaRow = (p: PluginInfo) => {
    const { actions, detail, stateText, ready, press, label } = resolvePlugin(p);
    const hasOpts = (p.optionsSchema?.length ?? 0) > 0;
    return (
      <View key={p.id} style={[styles.betaCard, { backgroundColor: t.card, borderColor: t.border }]}>
        <View style={styles.betaHead}>
          <PluginIcon id={p.id} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.text, fontSize: 16, fontWeight: '800' }}>{p.name}</Text>
            {detail ? <Text style={{ color: t.muted, fontSize: 12, marginTop: 2 }}>{detail}</Text> : null}
          </View>
          {hasOpts ? (
            <Pressable onPress={() => setConfigExt(p)} accessibilityLabel={`Configure ${p.name}`} style={[styles.gear, { backgroundColor: t.primarySoft }]}>
              <Ionicons name="settings-outline" size={17} color={t.primary} />
            </Pressable>
          ) : null}
          {stateText ? <Text style={{ color: ready ? t.ok : t.muted, fontWeight: '700', fontSize: 12 }}>{stateText}</Text> : null}
        </View>
        <Text style={{ color: t.muted, marginTop: 8, lineHeight: 19, fontSize: 13 }}>{tr(`hub.${p.id}` as const)}</Text>
        <View style={styles.betaRow}>
          {busy === p.id ? <ActivityIndicator color={t.primary} /> : actions.map((a) => {
            const primary = a !== 'remove';
            const disabled = !!busy || (a === 'remove' && locked && (p.kind === 'apk' || p.id === 'timelock' || p.id === 'focusmodes'));
            return (
              <Pressable key={a} onPress={() => press(a)} disabled={disabled} accessibilityRole="button"
                style={[styles.betaBtn, { backgroundColor: primary ? t.primary : t.primarySoft, opacity: disabled ? 0.45 : 1 }]}>
                <Text style={{ color: primary ? t.onPrimary : t.primary, fontWeight: '700', fontSize: 13 }}>{label(a)}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  };

  const heading = (text: string) => <Text style={[styles.heading, { color: t.muted }]}>{text}</Text>;

  const filtered = PLUGINS.filter((p) => {
    if (cat !== 'all' && p.category !== cat) return false;
    if (query.trim() && !p.name.toLowerCase().includes(query.trim().toLowerCase())) return false;
    return true;
  });

  return (
    <FullSheet title={tr('hub.title')} onClose={onClose}>
      {!betaUi ? (
        <>
          {heading(tr('hub.modules'))}
          {MODULES.map(([key, name]) => (
            <View key={key} style={styles.module}>
              <Text style={{ color: t.text, flex: 1, fontSize: 15.5 }}>{tr(name)}</Text>
              <Switch value={modules[key]} onValueChange={(v) => setSettings({ modules: { ...modules, [key]: v } })} trackColor={{ true: t.primary }} />
            </View>
          ))}
          {heading(tr('hub.features'))}
          {PLUGINS.filter((p) => p.kind === 'app').map(classicRow)}
          {heading(tr('hub.downloads'))}
          {PLUGINS.filter((p) => p.kind === 'download').map(classicRow)}
          {hasApks ? (
            <>
              {heading(tr('hub.companions'))}
              {PLUGINS.filter((p) => p.kind === 'apk').map(classicRow)}
              <Text style={{ color: t.muted, marginTop: 12, lineHeight: 19, fontSize: 12.5 }}>{tr('hub.blocked')}</Text>
            </>
          ) : null}
        </>
      ) : (
        <>
          <Text style={{ color: t.muted, lineHeight: 20, fontSize: 13.5 }}>Add the features you want. Remove any you don’t.</Text>
          <View style={[styles.searchBox, { backgroundColor: t.card, borderColor: t.border }]}>
            <Ionicons name="search-outline" size={18} color={t.muted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search plugins..."
              placeholderTextColor={t.muted}
              style={{ flex: 1, color: t.text, fontSize: 14, paddingVertical: 8 }}
            />
          </View>
          <View style={styles.catRow}>
            {CATS.map((c) => {
              const active = cat === c;
              return (
                <Pressable key={c} onPress={() => setCat(c)} style={[styles.catPill, { backgroundColor: active ? t.primary : t.card, borderColor: active ? t.primary : t.border }]}>
                  <Text style={{ color: active ? t.onPrimary : t.muted, fontWeight: '700', fontSize: 12.5, textTransform: 'capitalize' }}>{c}</Text>
                </Pressable>
              );
            })}
          </View>
          {filtered.map(betaRow)}
          {heading(tr('hub.modules'))}
          <View style={[styles.betaCard, { backgroundColor: t.card, borderColor: t.border }]}>
            {MODULES.map(([key, label], idx) => (
              <View key={key} style={[styles.modRow, idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.border, paddingTop: 10, marginTop: 10 }]}>
                <Text style={{ color: t.text, flex: 1, fontSize: 15, fontWeight: '600' }}>{tr(label)}</Text>
                <Switch value={modules[key]} onValueChange={(v) => setSettings({ modules: { ...modules, [key]: v } })} trackColor={{ true: t.primary }} />
              </View>
            ))}
          </View>
          {hasApks ? <Text style={{ color: t.muted, marginTop: 16, lineHeight: 19, fontSize: 12.5 }}>{tr('hub.blocked')}</Text> : null}
        </>
      )}

      {error ? <Text style={{ color: t.danger, marginTop: 12 }}>{error}</Text> : null}
      {configExt ? <ExtensionConfigSheet ext={configExt} onClose={() => setConfigExt(null)} /> : null}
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
  gear: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, marginTop: 14 },
  catRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  catPill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  betaCard: { borderWidth: 1, borderRadius: 22, padding: 15, marginTop: 12 },
  betaHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  betaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 12 },
  modRow: { flexDirection: 'row', alignItems: 'center' },
  betaBtn: { paddingHorizontal: 15, paddingVertical: 9, borderRadius: 12 },
});
