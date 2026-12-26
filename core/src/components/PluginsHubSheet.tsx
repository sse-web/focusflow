import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { FocusGuard } from '../../modules/focus-guard';
import { useT } from '../i18n';
import { fetchReleases, installPlugin, usePlugins } from '../plugins/bridge';
import { PLUGINS, type PluginRelease } from '../plugins/registry';
import { useShield } from '../shield';
import { R, useTheme } from '../theme';
import { focusActive, useTimer } from '../timer';
import { compareSemver } from '../version';
import { fmtBytes } from '../updates';
import FullSheet from './FullSheet';

/** Discover, install, update, set up and remove the companion plugins. */
export default function PluginsHubSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const tr = useT();
  const status = usePlugins();
  const [releases, setReleases] = useState<PluginRelease[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  // Removing a blocker in the middle of a strict session would be a way around it.
  const strict = useShield((s) => s.strict);
  const timer = useTimer();
  const locked = strict && focusActive(timer);
  const core = FocusGuard.updateInfo()?.versionName ?? '0';

  useEffect(() => { fetchReleases().then(setReleases).catch((e) => setError((e as Error).message)); }, []);

  const install = async (r: PluginRelease) => {
    if (!FocusGuard.canInstallPackages()) { FocusGuard.openInstallSettings(); return; }
    setBusy(r.id); setError('');
    try { await installPlugin(r); } catch (e) { setError((e as Error).message); }
    finally { setBusy(null); }
  };

  const Button = ({ label, onPress, primary, disabled }: { label: string; onPress: () => void; primary?: boolean; disabled?: boolean }) => (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button"
      style={[styles.btn, { backgroundColor: primary ? t.primary : t.primarySoft, opacity: disabled ? 0.5 : 1 }]}>
      <Text style={{ color: primary ? t.onPrimary : t.primary, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );

  return (
    <FullSheet title={tr('hub.title')} onClose={onClose}>
      <Text style={{ color: t.muted, lineHeight: 20 }}>{tr('hub.intro')}</Text>
      {PLUGINS.map((p) => {
        const s = status[p.id];
        const r = releases.find((x) => x.id === p.id);
        const tooNew = !!r && compareSemver(r.minCoreVersion, core) > 0;
        const newer = !!r && !!s?.installed && compareSemver(r.version, s.versionName) > 0;
        const state = !s?.installed ? tr('hub.notInstalled') : !s.trusted ? tr('hub.untrusted') : s.ready ? tr('hub.ready') : tr('hub.needSetup');
        return (
          <View key={p.id} style={[styles.card, { backgroundColor: t.card, borderColor: t.border }]}>
            <Text style={{ color: t.text, fontSize: 17, fontWeight: '700' }}>{p.name}</Text>
            <Text style={{ color: t.muted, marginTop: 4, lineHeight: 19 }}>{tr(p.descKey)}</Text>
            <Text style={{ color: t.muted, marginTop: 8, fontSize: 12.5 }}>{tr(p.permKey)}{r ? ` · ${fmtBytes(r.size)}` : ''}{s?.installed ? ` · v${s.versionName}` : ''}</Text>
            <Text style={{ color: s?.ready ? t.ok : t.text, marginTop: 6, fontWeight: '600' }}>{state}</Text>
            <View style={styles.row}>
              {busy === p.id ? <ActivityIndicator color={t.primary} /> : null}
              {r && (!s?.installed || newer) && !tooNew ? <Button primary disabled={!!busy} label={s?.installed ? tr('hub.update') : tr('hub.install')} onPress={() => { void install(r); }} /> : null}
              {s?.installed && s.trusted ? <Button label={tr('hub.setup')} onPress={() => FocusGuard.openPlugin(p.packageName)} /> : null}
              {s?.installed ? <Button label={tr('hub.remove')} disabled={locked} onPress={() => FocusGuard.uninstallPlugin(p.packageName)} /> : null}
            </View>
          </View>
        );
      })}
      {error ? <Text style={{ color: t.danger, marginTop: 12 }}>{error}</Text> : null}
      <Text style={{ color: t.muted, marginTop: 16, lineHeight: 19, fontSize: 12.5 }}>{tr('hub.blocked')}</Text>
    </FullSheet>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: R.card, padding: 16, marginTop: 14 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 12 },
  btn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14 },
});
