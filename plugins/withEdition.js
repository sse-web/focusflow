// Config plugin. FOCUSFLOW_EDITION=full builds FocusFlow (sse.world.focusflow.full) with WebGuardService.
// Anything else (the default, "lite") builds FocusFlow Lite (sse.world.focusflow.lite) with zero
// AccessibilityService manifest entries, resources, or DEX code.
const { withAndroidManifest } = require('expo/config-plugins');

const WEB_GUARD_SERVICE_NAME = 'expo.modules.focusguard.WebGuardService';

module.exports = function withEdition(config) {
  const isFull = process.env.FOCUSFLOW_EDITION === 'full';
  config = {
    ...config,
    name: isFull ? 'FocusFlow' : 'FocusFlow Lite',
    android: {
      ...config.android,
      package: isFull ? 'sse.world.focusflow.full' : 'sse.world.focusflow.lite',
    },
  };

  return withAndroidManifest(config, (c) => {
    if (!isFull) return c;
    const app = c.modResults.manifest.application[0];
    app.service = app.service || [];
    const exists = app.service.some((s) => s.$ && s.$['android:name'] === WEB_GUARD_SERVICE_NAME);
    if (!exists) {
      app.service.push({
        $: {
          'android:name': WEB_GUARD_SERVICE_NAME,
          'android:exported': 'true',
          'android:label': 'FocusFlow website blocker',
          'android:permission': 'android.permission.BIND_ACCESSIBILITY_SERVICE',
        },
        'intent-filter': [
          {
            action: [
              {
                $: {
                  'android:name': 'android.accessibilityservice.AccessibilityService',
                },
              },
            ],
          },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.accessibilityservice',
              'android:resource': '@xml/ff_web_guard',
            },
          },
        ],
      });
    }
    return c;
  });
};
