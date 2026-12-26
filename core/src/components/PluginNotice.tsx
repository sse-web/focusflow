import React, { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { FocusGuard } from '../../modules/focus-guard';
import { useT } from '../i18n';
import { usePlugins } from '../plugins/bridge';
import { PLUGINS, type PluginId } from '../plugins/registry';
import { useTheme } from '../theme';
import PluginsHubSheet from './PluginsHubSheet';

/** A one-line prompt shown while a feature's plugin is missing or not switched on. */
export default function PluginNotice({ id }: { id: PluginId }) {
  const t = useTheme();
  const tr = useT();
  const s = usePlugins()[id];
  const [hub, setHub] = useState(false);
  const info = PLUGINS.find((p) => p.id === id);
  if (!info || s?.ready) return null;
  const setup = !!s?.installed && s.trusted;
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => (setup ? FocusGuard.openPlugin(info.packageName) : setHub(true))}>
        <Text style={{ color: t.danger, marginTop: 8 }}>{(setup ? tr('hub.noticeSetup') : tr('hub.noticeInstall')).replace('{name}', info.name)}</Text>
      </Pressable>
      {hub ? <PluginsHubSheet onClose={() => setHub(false)} /> : null}
    </>
  );
}
