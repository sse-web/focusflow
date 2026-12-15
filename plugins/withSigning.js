// Expo config plugin. Runs during `expo prebuild` and edits the generated android/app/build.gradle so that:
//  - release builds are signed with the key from environment variables (set by the GitHub workflow), and
//  - versionCode / versionName come from the workflow run number and the git tag.
// Without those variables, the build falls back to the debug key and version 1.0.0, so local builds still work.
const { withAppBuildGradle } = require('expo/config-plugins');

module.exports = function withSigning(config) {
  return withAppBuildGradle(config, (c) => {
    let s = c.modResults.contents;
    if (s.includes('FOCUSFLOW_SIGNING')) return c;

    // release build type: use the release key when KEYSTORE_PATH is set
    s = s.replace(
      /(release\s*\{[^}]*?)signingConfig signingConfigs\.debug/,
      '$1signingConfig System.getenv("KEYSTORE_PATH") ? signingConfigs.release : signingConfigs.debug'
    );
    // define the release signing config
    s = s.replace(
      /signingConfigs\s*\{/,
      `signingConfigs {
        // FOCUSFLOW_SIGNING
        release {
            if (System.getenv("KEYSTORE_PATH")) {
                storeFile file(System.getenv("KEYSTORE_PATH"))
                storePassword System.getenv("KEYSTORE_PASSWORD")
                keyAlias System.getenv("KEY_ALIAS")
                keyPassword System.getenv("KEY_PASSWORD")
            }
        }`
    );
    s = s.replace(/versionCode\s+\d+/, 'versionCode (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInteger()');
    s = s.replace(/versionName\s+"[^"]*"/, 'versionName (System.getenv("APP_VERSION") ?: "1.0.0")');
    c.modResults.contents = s;
    return c;
  });
};
