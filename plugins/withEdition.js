// Config plugin. FOCUSFLOW_EDITION=full registers the website-blocking AccessibilityService in the app manifest.
// Anything else (the default, "lite") leaves it out completely — neither the manifest nor the compiled DEX
// (see modules/focus-guard/android/build.gradle) contains any AccessibilityService code or resources.
const { withAndroidManifest } = require('expo/config-plugins');

const WEB_GUARD_SERVICE_NAME = 'expo.modules.focusguard.WebGuardService';

module.exports = function withEdition(config) {
  return withAndroidManifest(config, (c) => {
    if (process.env.FOCUSFLOW_EDITION !== 'full') return c;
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
