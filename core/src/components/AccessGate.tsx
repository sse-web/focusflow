import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FocusGuard } from '../../modules/focus-guard';
import { useT } from '../i18n';
import { usePlugins } from '../plugins/bridge';
import { PLUGINS } from '../plugins/registry';
import { R, useTheme } from '../theme';
import PluginsHubSheet from './PluginsHubSheet';

/** First screen of Full until Accessibility is on. It goes away by itself once Shield+ is ready. */
export default function AccessGate() {
  const t = useTheme();
  const tr = useT();
  const insets = useSafeAreaInsets();
  const shield = usePlugins().shield;
  const [hub, setHub] = useState(false);
  const installed = !!shield?.installed && shield.trusted;
  const info = PLUGINS.find((p) => p.id === 'shield')!;
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}>
        <Text style={{ color: t.text, fontSize: 24, fontWeight: '700' }}>{tr('hub.gateTitle')}</Text>
        <Text style={{ color: t.muted, fontSize: 15.5, lineHeight: 23, marginTop: 14 }}>{tr('hub.gateText')}</Text>
        <Text style={{ color: t.muted, fontSize: 13, lineHeight: 19, marginTop: 14 }}>{tr('hub.blocked')}</Text>
        <Pressable accessibilityRole="button" onPress={() => (installed ? FocusGuard.openPlugin(info.packageName!) : setHub(true))}
          style={{ backgroundColor: t.primary, borderRadius: R.card, padding: 16, marginTop: 24, alignItems: 'center' }}>
          <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>{installed ? tr('hub.gateSetup') : tr('hub.gateGet')}</Text>
        </Pressable>
      </ScrollView>
      {hub ? <PluginsHubSheet onClose={() => setHub(false)} /> : null}
    </View>
  );
}
