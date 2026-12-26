// Declares the signature permission shared with the plugins, and lets Core see the official plugin packages.
const { withAndroidManifest } = require('expo/config-plugins');

const PERMISSION = 'sse.world.focusflow.permission.PLUGIN_BRIDGE';
const PACKAGES = ['shield', 'reels', 'wallpaper', 'timelock', 'widget', 'language', 'sounds'].map((n) => `sse.world.focusflow.plugin.${n}`);

module.exports = function withPluginBridge(config) {
  return withAndroidManifest(config, (c) => {
    const m = c.modResults.manifest;
    const add = (key, name, extra) => {
      m[key] = m[key] || [];
      if (!m[key].some((x) => x.$?.['android:name'] === name)) m[key].push({ $: { 'android:name': name, ...extra } });
    };
    add('permission', PERMISSION, { 'android:protectionLevel': 'signature' });
    add('uses-permission', PERMISSION);
    m.queries = m.queries || [{}];
    const q = m.queries[0];
    q.package = q.package || [];
    for (const name of PACKAGES) if (!q.package.some((p) => p.$['android:name'] === name)) q.package.push({ $: { 'android:name': name } });
    return c;
  });
};
