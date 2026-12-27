#!/usr/bin/env node
// Runs the app's real TypeScript logic under Node, with the phone and libraries replaced by small stand-ins.
// Run from the repository root:  node tests/logic/run.js
const fs = require('fs'), path = require('path'), Module = require('module'), cp = require('child_process');
const root = path.join(__dirname, '..', '..');
let ts;
try { ts = require(path.join(root, 'node_modules', 'typescript')); }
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
  isMetered: () => true, installedDownloads: () => ({ languages: Object.keys(langFiles), sounds: [] }), setConfig: (j) => { native.config = j; }, setDnd: () => {} };
const stubs = {
  zustand: { create }, 'zustand/middleware': { persist: (f) => f, createJSONStorage: () => null },
  '@react-native-async-storage/async-storage': {}, 'react': {}, 'react-native': { Alert: { alert() {} }, AppState: { addEventListener: () => ({ remove() {} }) } },
  'expo-notifications': { setNotificationHandler() {}, addNotificationResponseReceivedListener: () => ({ remove() {} }), SchedulableTriggerInputTypes: {}, AndroidImportance: {}, setNotificationChannelAsync: async () => {}, getPermissionsAsync: async () => ({}), requestPermissionsAsync: async () => ({}), scheduleNotificationAsync: async () => '', cancelScheduledNotificationAsync: async () => {}, cancelAllScheduledNotificationsAsync: async () => {}, getAllScheduledNotificationsAsync: async () => [] },
  'expo-audio': { setAudioModeAsync: async () => {}, createAudioPlayer: (src) => { sounds.push(src); return { play() {}, pause() {}, release() {} }; } }, 'expo-constants': {},
  'expo-file-system': { File: class { delete() {} }, Directory: class {}, Paths: {} },
};
process.env.EXPO_PUBLIC_EDITION = process.env.EXPO_PUBLIC_EDITION || 'full';
process.env.EXPO_PUBLIC_PACKS_URL = 'https://example.test/packs/index.json';
let plugins = [];
var langFiles = {};
Object.assign(native, { getPlugins: () => plugins, readLanguage: (c) => langFiles[c] || '' });
const sounds = [];
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req in stubs) return stubs[req];
  if (req.endsWith('modules/focus-guard')) return { FocusGuard: native };
  return load.call(this, req, parent, ...rest);
};
const src = (p) => require(path.join(root, 'src', p + '.ts'));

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
  const index = JSON.parse(fs.readFileSync(path.join(root, 'packs', 'index.json'), 'utf8'));
  const list = data.parseIndex(index);
  ok(list.length === index.packs.length, 'every published pack is accepted');
  ok(index.packs.filter((p) => p.file).every((p) => fs.statSync(path.join(root, 'packs', p.file)).size === p.size), 'sound sizes match the files');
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
  const { useSettings } = src('settings'), sync = src('guardSync'), useB = src('plugins/useBuiltin'), actions = src('plugins/actions');
  const full = process.env.EXPO_PUBLIC_EDITION === 'full';
  useShield.getState().update({ appTimers: [{ pkg: 'a', limitMin: 5, enabled: true, exemptStudy: false }], adultOn: true });
  const stop = sync.startGuardSync();
  ok(JSON.parse(native.config).appTimers.length === 1, 'someone who already had app timers keeps them after updating');
  useB.setBuiltin('timelock', false);
  ok(JSON.parse(native.config).appTimers.length === 0, 'turning App Time Lock off stops the timers');
  useB.setBuiltin('timelock', true);
  ok(JSON.parse(native.config).appTimers.length === 1, 'and turning it on brings them back');
  ok(JSON.parse(native.config).adult === full, full ? 'Full sends the 18+ filter' : 'Lite never sends web rules');
  stop();

  // plugin rows
  ok(!actions.builtinOn('widget', {}, { timers: true, wallpaper: true }) && actions.builtinOn('wallpaper', {}, { timers: false, wallpaper: true }), 'only features already in use start on');
  ok(actions.appActions(false).join() === 'add' && actions.appActions(true).join() === 'open,remove', 'built-in plugins: Remove only when added');
  ok(actions.downloadActions(0, 6).join() === 'download' && actions.downloadActions(6, 6).join() === 'remove' && !actions.downloadActions(2, 6).includes('setup'), 'downloads never show Setup');
  ok(actions.apkActions(false, false, true, false).join() === 'install' && actions.apkActions(true, true, true, false).join() === 'setup,remove' && actions.apkActions(true, false, false, false).join() === 'remove', 'companion app buttons');
  const listed = src('plugins/registry').PLUGINS.map((p) => p.id);
  ok(listed.includes('shield') === full && listed.includes('reels') === full && listed.length === (full ? 7 : 5), 'Lite lists no Accessibility plugin');

  // languages and downloads
  const downloads = src('plugins/downloads'), i18n = src('i18n');
  const index2 = JSON.parse(fs.readFileSync(path.join(root, 'packs', 'index.json'), 'utf8'));
  ok(downloads.parseFiles(index2).length === index2.files.length && index2.files.filter((f) => f.kind === 'languages').length === 32, '32 languages and every sound are listed');
  ok(downloads.parseFiles({ files: [{ kind: 'sounds', name: '../x.wav', path: 'sounds/x.wav', sha256: 'a'.repeat(64) }, { kind: 'toString', name: 'a', path: 'sounds/a.wav', sha256: 'a'.repeat(64) }, { kind: 'sounds', name: 'rain.wav', path: 'https://evil/rain.wav', sha256: 'a'.repeat(64) }] }).length === 0, 'unsafe download entries are dropped');
  ok(i18n.BUILT_IN.join() === 'en,hi' && useSettings.getState().lang === 'en', 'English and Hindi built in, English default');
  const frRaw = fs.readFileSync(path.join(root, 'locales', 'fr.json'), 'utf8');
  useSettings.getState().set({ lang: 'fr' });
  ok(i18n.translate('hub.install') === 'Install', 'a language not yet downloaded shows English');
  global.fetch = async () => ({ ok: true, json: async () => index2 });
  native.downloadFile = async (j) => { const f = JSON.parse(j); if (f.name === 'fr.json') langFiles.fr = frRaw; return ''; };
  await downloads.downloadOne('languages', 'fr');
  ok(i18n.translate('shield.new') === JSON.parse(frRaw)['shield.new'], 'after the download its strings are used at once');

  let writes = 0;
  native.downloadFile = async () => { writes++; return ''; };
  await Promise.all([downloads.downloadOne('sounds', 'rain'), downloads.downloadOne('sounds', 'rain')]);
  ok(writes === 1, 'two taps download a file once');

  // focus sound, with the running timer changing twice a second as it does in the app
  const timer = src('timer').useTimer, player = src('sounds');
  native.soundFile = (n) => `file:///${n}.wav`;
  useSettings.getState().set({ ambient: 'rain' });
  timer.setState({ running: true, mode: 'focus', total: 1500, left: 1500, endAt: Date.now() + 1500000 });
  const stopSound = player.startSoundSync();
  let left = 1500;
  const ticking = setInterval(() => timer.setState({ left: --left }), 500);
  await new Promise((r) => setTimeout(r, 3600));
  ok(sounds.length === 1 && sounds[0] === 'file:///rain.wav', 'the focus sound starts while the timer is running, once');
  useSettings.getState().set({ ambient: 'fan' });
  await new Promise((r) => setTimeout(r, 3600));
  ok(sounds.length === 2 && sounds[1] === 'file:///fan.wav', 'choosing another sound switches to it');
  clearInterval(ticking); stopSound(); timer.setState({ running: false });

  // patches: the website offers none, the release does
  const { releaseType } = src('version');
  ok(releaseType('3.6.0', '4.0.0') === 'major' && releaseType('3.5.1', '3.6.0') === 'minor' && releaseType('3.6.0', '3.6.1') === 'patch', 'major, minor and small fix');
  const site = { version: '3.7.0', versionCode: 2, notes: '', apk: { url: 'u', size: 1000, sha256: 'new' }, patches: [] };
  let published = { apk: { sha256: 'new' }, patches: [{ name: 'a.patch', size: 50, sha256: 'p', fromSha256: 'old', fromVersion: '3.5.0', algo: 'bsdiff-bz2' }] };
  global.fetch = async (url) => ({ ok: true, json: async () => (String(url).includes('FocusFlow-update-') ? published : { updateAvailable: true, latest: site }) });
  const recheck = async () => { up.useUpdate.setState({ status: 'idle' }); await up.checkForUpdate({ manual: true }); return up.useUpdate.getState(); };
  let state = await recheck();
  ok(state.patch && state.patch.url.endsWith('/download/v3.7.0/a.patch'), 'the patch is found in the release when the website sends none');
  published = { ...published, patches: [{ ...published.patches[0], fromSha256: 'someone-else' }] };
  state = await recheck();
  ok(!state.patch && state.patchNote === 'mismatch', 'and the app says why when none fits');
  published = { apk: { sha256: 'different' }, patches: published.patches };
  ok((await recheck()).patchNote === 'none', 'a patch list for a different APK is ignored');

  // the website is asked by version name only, and serves the plugin list
  const asked = [];
  global.fetch = async (url) => { asked.push(String(url)); return { ok: true, json: async () => ({ updateAvailable: false, plugins: [{ id: 'shield' }] }) }; };
  up.useUpdate.setState({ status: 'idle' });
  await up.checkForUpdate({ manual: true });
  ok(asked[0].includes('version=3.5.0') && !asked[0].includes('code='), 'no build number is sent, so a manual build still gets releases');
  asked.length = 0;
  const fromSite = await src('plugins/bridge').fetchReleases();
  ok(fromSite.length === 1 && asked.length === 1 && asked[0].endsWith('/api/plugins/focusflow'), 'plugins come from the website');

  // preview when choosing a sound
  const before2 = sounds.length;
  ok(player.previewSound('rain') && sounds.length === before2 + 1, 'choosing a sound plays it even with no session');

  // weekly report picture
  const card = JSON.parse(src('reportCard').cardData({ range: 'r', minutes: 150, prevMinutes: 100, sessions: 3, tasksDone: 2, streak: 4, blocked: 5, days: [{ label: 'Mon', minutes: 30 }, { label: 'Tue', minutes: 60 }], subjects: [{ name: 'Math', minutes: 90, color: '#000000' }] },
    { vs: 'vs last week' }, {}, (m) => `${m}m`));
  ok(card.delta === '+50% vs last week' && card.days[1].frac === 1 && card.days[0].frac === 0.5 && card.stats.map((x) => x.value).join() === '3,2,4,5' && card.subjects[0].time === '90m', 'report card numbers');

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

  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
