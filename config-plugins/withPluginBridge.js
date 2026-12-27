// Full only: lets the app see the two Accessibility plugins and answer them. Lite gets none of this.
const { withAndroidManifest } = require('expo/config-plugins');

const PERMISSION = 'sse.world.focusflow.permission.PLUGIN_BRIDGE';
const PACKAGES = ['shield', 'reels', 'quiet'].map((n) => `sse.world.focusflow.plugin.${n}`);

module.exports = function withPluginBridge(config) {
  if (process.env.FOCUSFLOW_EDITION !== 'full') return config;
  return withAndroidManifest(config, (c) => {
    const m = c.modResults.manifest;
    const add = (list, name, extra) => {
      if (!list.some((x) => x.$?.['android:name'] === name)) list.push({ $: { 'android:name': name, ...extra } });
    };
    add((m.permission = m.permission || []), PERMISSION, { 'android:protectionLevel': 'signature' });
    add((m['uses-permission'] = m['uses-permission'] || []), PERMISSION);
    m.queries = m.queries || [{}];
    const q = m.queries[0];
    q.package = q.package || [];
    for (const name of PACKAGES) add(q.package, name);
    const app = m.application[0];
    add((app.provider = app.provider || []), 'expo.modules.focusguard.CoreBridgeProvider', {
      'android:authorities': `${c.android.package}.bridge`,
      'android:exported': 'true',
      'android:permission': PERMISSION,
    });
    return c;
  });
};
