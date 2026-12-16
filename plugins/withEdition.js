// Config plugin. FOCUSFLOW_EDITION=full keeps the website-blocking accessibility service in the app.
// Anything else (the default, "lite") removes it, so the lite APK contains no accessibility service at all.
const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function withEdition(config) {
  return withAndroidManifest(config, (c) => {
    if (process.env.FOCUSFLOW_EDITION === 'full') return c;
    const manifest = c.modResults.manifest;
    manifest.$['xmlns:tools'] = manifest.$['xmlns:tools'] || 'http://schemas.android.com/tools';
    const app = manifest.application[0];
    app.service = app.service || [];
    app.service.push({ $: { 'android:name': 'expo.modules.focusguard.WebGuardService', 'tools:node': 'remove' } });
    return c;
  });
};
