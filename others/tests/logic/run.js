#!/usr/bin/env node
// Runs the app's real TypeScript logic under Node, with the phone and libraries replaced by small stand-ins.
// Run from the repository root:  node others/tests/logic/run.js
const fs = require('fs'), path = require('path'), Module = require('module'), cp = require('child_process');
const root = path.join(__dirname, '..', '..', '..');
let ts;
try { ts = require(path.join(root, 'core', 'node_modules', 'typescript')); }
catch { ts = require(path.join(cp.execSync('npm root -g').toString().trim(), 'typescript')); }
require.extensions['.ts'] = (m, file) => m._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, file);

// ---- stand-ins
const create = () => (init) => {
  let state; const subs = new Set();
  const get = () => state;
  const set = (p) => { state = { ...state, ...(typeof p === 'function' ? p(state) : p) }; subs.forEach((f) => f(state)); };
  state = init(set, get);
  const use = (sel) => (sel ? sel(state) : state);
  return Object.assign(use, { getState: get, setState: set, subscribe: (f) => (subs.add(f), () => subs.delete(f)), persist: { hasHydrated: () => true, onFinishHydration: () => () => {} } });
};
const native = { available: true, sha: 'old', config: '', updateInfo: () => ({ versionName: '3.5.0', versionCode: 9 }), installedSha: async () => native.sha,
  isMetered: () => true, setConfig: (j) => { native.config = j; }, setDnd: () => {} };
const stubs = {
  zustand: { create }, 'zustand/middleware': { persist: (f) => f, createJSONStorage: () => null },
  '@react-native-async-storage/async-storage': {}, 'react': {}, 'react-native': { AppState: { addEventListener: () => ({ remove() {} }) } },
  'expo-notifications': { setNotificationHandler() {}, addNotificationResponseReceivedListener: () => ({ remove() {} }), SchedulableTriggerInputTypes: {}, AndroidImportance: {}, setNotificationChannelAsync: async () => {}, getPermissionsAsync: async () => ({}), requestPermissionsAsync: async () => ({}), scheduleNotificationAsync: async () => '', cancelScheduledNotificationAsync: async () => {}, cancelAllScheduledNotificationsAsync: async () => {}, getAllScheduledNotificationsAsync: async () => [] },
  'expo-audio': {}, 'expo-constants': {},
  'expo-file-system': { File: class { delete() {} }, Directory: class {}, Paths: {} },
};
process.env.EXPO_PUBLIC_EDITION = process.env.EXPO_PUBLIC_EDITION || 'full';
let plugins = [];
const langFiles = {};
Object.assign(native, { getPlugins: () => plugins, readLanguage: (c) => langFiles[c] || '' });
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req in stubs) return stubs[req];
  if (req.endsWith('modules/focus-guard')) return { FocusGuard: native };
  return load.call(this, req, parent, ...rest);
};
const src = (p) => require(path.join(root, 'core', 'src', p + '.ts'));

let fails = 0;
const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fails++; };

(async () => {
  const { compareSemver } = src('version');
  ok(compareSemver('3.5.0', '3.4.2') > 0 && compareSemver('3.10.0', '3.9.9') > 0 && compareSemver('3.5.0', '3.5.0') === 0 && compareSemver('3.4.9', '3.5.0') < 0, 'version comparison');

  // updater
  const up = src('updates');
  let latest;
  global.fetch = async () => ({ ok: true, json: async () => ({ updateAvailable: true, latest }) });
  const check = async (version, versionCode, sha) => {
    latest = { version, versionCode, notes: '', apk: { url: 'u', size: 100, sha256: sha }, patches: [] };
    up.useUpdate.setState({ status: 'idle' });
    await up.checkForUpdate({ manual: true });
    return up.useUpdate.getState().status;
  };
  ok(await check('3.5.0', 999, 'new') === 'uptodate', 'same version with a higher build number is not offered (the 3.4.2 loop)');
  ok(await check('3.4.2', 999, 'new') === 'uptodate', 'an older version is not offered');
  ok(await check('3.5.1', 10, 'OLD') === 'uptodate', 'an APK identical to the installed one is not offered');
  ok(await check('3.5.1', 10, 'new') === 'available', 'a newer version is offered');

  // wallpaper settings
  const wp = src('wallpaper');
  const exams = ['JEE', 'NDA', 'NEET'].map((name, i) => ({ id: 'e' + i, name, date: `2027-0${i + 1}-10`, createdAt: 0 }));
  const cfg = { ...wp.defaultWallpaper('e0'), examIds: ['e2', 'e0'], examId: 'e0', layout: 'all' };
  let j = JSON.parse(wp.nativeConfig(exams, cfg));
  ok(j.exams.map((e) => e.name).join() === 'NEET,JEE' && j.name === 'JEE', 'exams keep the chosen order, hero is the chosen one');
  const legacy = { ...wp.defaultWallpaper('e1') }; delete legacy.examIds; delete legacy.layout;
  j = JSON.parse(wp.nativeConfig(exams, legacy));
  ok(j.exams.length === 1 && j.name === 'NDA' && j.layout === 'single', 'settings saved by 3.4.x still work');
  j = JSON.parse(wp.nativeConfig(exams, { ...cfg, theme: { id: 't', colors: ['#000000', '#111111', '#222222'], accent: '#ffffff' } }));
  ok(j.accent === '#ffffff' && j.colors.length === 3, 'a theme reaches the native drawing code');

  // packs
  const data = src('plugins/packData');
  const index = JSON.parse(fs.readFileSync(path.join(root, 'others', 'packs', 'index.json'), 'utf8'));
  const list = data.parseIndex(index);
  ok(list.length === index.packs.length, 'every published pack is accepted');
  ok(index.packs.filter((p) => p.file).every((p) => fs.statSync(path.join(root, 'others', 'packs', p.file)).size === p.size), 'sound sizes match the files');
  ok(data.parseIndex({ packs: [{ id: 'x', type: 'sound', name: 'x', file: '../a.wav', size: 1 }, { id: '../x', type: 'study', name: 'x' }, null] }).length === 0, 'unsafe entries are dropped');
  const packs = src('plugins/packs'), { useShield } = src('shield'), { useTimer } = src('timer');
  const before = [...useShield.getState().studyKeywords];
  const jee = list.find((p) => p.id === 'study-jee');
  await packs.installPack(jee);
  ok(useShield.getState().studyKeywords.length > before.length, 'installing a study pack adds words');
  packs.removePack('study-jee');
  ok(JSON.stringify(useShield.getState().studyKeywords) === JSON.stringify(before), 'removing it leaves the earlier words exactly');
  useTimer.setState({ running: true, mode: 'focus', endAt: Date.now() + 60000, total: 60, left: 30 });
  if (packs.studyLocked()) ok(await packs.installPack(jee).then(() => false, () => true), 'study words cannot change during a session');
  else ok(false, 'test could not start a focus session');

  // rules sent to Android
  const { useSettings } = src('settings'), sync = src('guardSync');
  useShield.getState().update({ appTimers: [{ pkg: 'a', limitMin: 5, enabled: true, exemptStudy: false }] });
  const stop = sync.startGuardSync();
  ok(JSON.parse(native.config).appTimers.length === 0, 'no time limits without the App Time Lock plugin');
  plugins = [{ id: 'timelock', trusted: true }];
  useShield.getState().update({ adultOn: true });
  ok(JSON.parse(native.config).appTimers.length === 1, 'with the plugin, time limits are sent');
  const full = process.env.EXPO_PUBLIC_EDITION === 'full';
  ok(JSON.parse(native.config).adult === full, full ? 'Full sends the 18+ filter' : 'Lite never sends web rules');
  const listed = src('plugins/registry').PLUGINS.map((p) => p.id);
  ok(listed.includes('shield') === full && listed.includes('reels') === full && listed.includes('language'), 'the plugin list matches the edition');

  // app logos
  let drawn = 0;
  native.appIcon = async (p) => { drawn++; return p === 'gone' ? '' : 'data:' + p; };
  const icons = src('appIcons');
  await Promise.all([icons.loadIcon('a.b'), icons.loadIcon('a.b')]);
  await icons.loadIcon('a.b');
  ok(drawn === 1 && icons.cachedIcon('a.b') === 'data:a.b', 'each app logo is drawn once');
  await icons.loadIcon('gone'); await icons.loadIcon('gone');
  ok(drawn === 3, 'a missing logo is tried again');

  // Full's first screen
  const { accessRequired } = src('access');
  ok(accessRequired(true, true, false) && !accessRequired(true, true, true), 'Full is held until Accessibility is on');
  ok(!accessRequired(false, true, false), 'Lite is never held');

  // languages
  const i18n = src('i18n');
  ok(i18n.BUILT_IN.join() === 'en,hi', 'only English and Hindi are built in');
  ok(useSettings.getState().lang === 'en', 'English is the default');
  const fr = fs.readFileSync(path.join(root, 'others', 'locales', 'fr.json'), 'utf8');
  useSettings.getState().set({ lang: 'fr' });
  ok(i18n.translate('hub.install') === 'Install', 'without the Languages plugin, another language shows English');
  langFiles.fr = fr;
  await new Promise((r) => setTimeout(r, 3100));
  ok(JSON.parse(fr)['shield.new'] !== undefined && i18n.translate('shield.new') === JSON.parse(fr)['shield.new'], 'with the plugin, its strings are used');
  useSettings.getState().set({ modules: { timers: false, exams: true, cards: true } });
  ok(JSON.parse(native.config).appTimers.length === 0, 'switching the module off stops the timers');
  stop();

  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
