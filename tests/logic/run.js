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
  '@react-native-async-storage/async-storage': {}, 'react': { createElement: (type, props) => ({ type, props }) }, 'react-native': { Alert: { alert() {} }, AppState: { addEventListener: () => ({ remove() {} }) } },
  'expo-notifications': { setNotificationHandler() {}, addNotificationResponseReceivedListener: () => ({ remove() {} }), SchedulableTriggerInputTypes: {}, AndroidImportance: {}, setNotificationChannelAsync: async () => {}, getPermissionsAsync: async () => ({}), requestPermissionsAsync: async () => ({}), scheduleNotificationAsync: async () => '', cancelScheduledNotificationAsync: async () => {}, cancelAllScheduledNotificationsAsync: async () => {}, getAllScheduledNotificationsAsync: async () => [] },
  'expo-sensors': { Accelerometer: { setUpdateInterval() {}, addListener: () => ({ remove() {} }) } }, 'expo-keep-awake': {}, 'socket.io-client': { io: () => null },
  'expo-audio': { setAudioModeAsync: async () => {}, createAudioPlayer: (src) => { sounds.push(src); return { play() {}, pause() {}, release() {} }; } }, 'expo-constants': {},
  'expo-file-system': { File: class { delete() {} }, Directory: class {}, Paths: {} },
};
process.env.EXPO_PUBLIC_EDITION = process.env.EXPO_PUBLIC_EDITION || 'full';
process.env.EXPO_PUBLIC_PACKS_URL = 'https://example.test/packs/index.json';
let plugins = [];
var langFiles = {};
Object.assign(native, { getPlugins: () => plugins, readLanguage: (c) => langFiles[c] || '' });
const sounds = [];
Object.assign(stubs, { 'expo-auth-session': { makeRedirectUri: () => '' }, 'expo-web-browser': { maybeCompleteAuthSession() {} }, 'expo-secure-store': {}, 'expo-crypto': {}, 'expo-linking': {} });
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
  ok(listed.includes('shield') === full && listed.includes('reels') === full && listed.length === (full ? 18 : 15), 'Lite lists no Accessibility plugin');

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

  // study plugins
  const L = src('extras/logic');
  ok(L.review(0, true, '2026-12-30').due === '2027-01-02' && L.review(3, true, '2027-01-01').box === 3 && L.review(2, false, '2027-01-01').due === '2027-01-02', 'spaced repetition: 1, 3, 7, 21 days');
  ok(L.habitStreak(['2026-12-31', '2027-01-01'], '2027-01-02') === 2 && L.habitStreak(['2026-12-30'], '2027-01-02') === 0, 'habit streaks cross the new year');
  let fs1 = { wasDown: false, paused: false }, act;
  [fs1, act] = L.flip(fs1, 0.9, 1, true, false); ok(act === null, 'flip: holding the phone before putting it down does nothing');
  [fs1] = L.flip(fs1, -0.95, 1, true, false); [fs1, act] = L.flip(fs1, 0.5, 1, true, false); ok(act === 'pause', 'flip: picking it up pauses');
  [fs1, act] = L.flip(fs1, -0.95, 1, false, false); ok(act === 'resume', 'flip: face down again resumes');
  ok(L.flip({ wasDown: true, paused: false }, 0.95, -1, true, true)[1] === null && L.flip({ wasDown: true, paused: false }, -0.9, -1, true, true)[1] === 'warn', 'flip: strict warns instead, on either sensor sign');
  const Q = String.fromCharCode(34);
  ok(L.csv([['=SUM(A1)', 'a,b', 'say ' + Q + 'x' + Q]]) === [String.fromCharCode(39) + '=SUM(A1)', Q + 'a,b' + Q, Q + 'say ' + Q + Q + 'x' + Q + Q + Q].join(',') + String.fromCharCode(10), 'CSV is safe to open in a spreadsheet');
  const cardPacks = data.parseIndex(index).filter((p) => p.type === 'cards');
  ok(cardPacks.length === 4 && cardPacks.every((p) => p.cards.length >= 6), 'formula packs load');
  const { useExtras } = src('extras/store');
  await packs.installPack(cardPacks[0]); ok(useExtras.getState().notes.length === cardPacks[0].cards.length, 'a formula pack fills revision');
  packs.removePack(cardPacks[0].id); ok(useExtras.getState().notes.length === 0, 'and leaves with it');

  // lockdown
  useB.setBuiltin('focusmodes', true);
  useExtras.setState({ modes: { lockdown: true, flip: false, zen: false, chain: false } });
  useShield.getState().update({ allowed: ['a.b'], mode: 'BLOCK_SELECTED' });
  timer.setState({ running: true, mode: 'focus', total: 1500, left: 1400, endAt: Date.now() + 1400000 });
  const stop2 = sync.startGuardSync();
  ok(JSON.parse(native.config).allowOnly === true && JSON.parse(native.config).allowed.length === 0, 'lockdown allows nothing extra during a session');
  timer.setState({ running: false, left: 1500 });
  ok(JSON.parse(native.config).allowOnly === false && JSON.parse(native.config).allowed.join() === 'a.b', 'and the normal rules return afterwards');
  stop2();

  // live presence
  const pr = src('presence');
  ok(pr.presenceOf({ running: true, mode: 'focus', endAt: 5 }).status === 'focusing' && pr.presenceOf({ running: false, mode: 'focus', endAt: 0 }).status === 'online', 'timer to presence');
  ok(pr.pill({ status: 'focusing', endAt: 18 * 60000 }, 0) === 'Focusing · 18m left' && pr.pill(undefined) === '', 'status pill');

  // leaderboard and sanity limits
  const social = await import(require('url').pathToFileURL(path.join(root, 'token-proxy', 'lib', 'social.mjs')).href);
  const now = Date.parse('2027-01-05T12:00:00Z');
  const real = Date.now; Date.now = () => now;
  const c1 = social.clampStats({ day: '2027-01-05', week: '2027-01-04', todayMin: 99999, weekMin: 99999, streak: 9999 }, undefined, now);
  ok(c1.todayMin === 1440 && c1.weekMin === 10080 && c1.streak === 3650, 'totals are capped');
  const c2 = social.clampStats({ day: '2027-01-05', week: '2027-01-04', todayMin: 600, weekMin: 600, streak: 50 }, { day: '2027-01-05', week: '2027-01-04', todayMin: 30, weekMin: 30, streak: 3, at: now - 10 * 60000 }, now);
  ok(c2.todayMin === 45 && c2.weekMin === 45 && c2.streak === 4, 'impossible jumps are cut back');
  const entry = (pid, todayMin, at) => ({ pid, name: pid, todayMin, weekMin: todayMin, streak: 1, level: 1, day: '2027-01-05', week: '2027-01-04', at });
  const list2 = Array.from({ length: 60 }, (_, i) => entry('p' + i, 600 - i, i));
  const board = social.rankBoard(list2, 'p55', 'today', '2027-01-05', '2027-01-04');
  ok(board.top.length === 50 && board.top[0].name === 'p0' && board.me.rank === 56 && !('pid' in board.top[0]), 'top 50, own rank below it, no ids sent');
  ok(social.rankBoard([{ ...entry('old', 500, 1), day: '2027-01-01' }], 'x', 'today', '2027-01-05', '2027-01-04').top.length === 0, 'an old day does not count as today');

  // the API itself, against an in-memory store
  const kv = new Map();
  const api = social.createSocial({ kvGet: async (k) => kv.get(k) ?? null, kvSet: async (k, v) => { kv.set(k, v); }, kvDel: async (k) => { kv.delete(k); } });
  const A = 'a'.repeat(24), B = 'b'.repeat(24), stats = { todayMin: 20, weekMin: 20, streak: 1, level: 1, day: '2027-01-05', week: '2027-01-04' };
  await api(A, 'me', { name: 'Asha', stats });
  await api(B, 'me', { name: 'Ben', stats, leaderboardOptIn: true });
  let lb = (await api(A, 'leaderboard', { scope: 'global', period: 'today', day: '2027-01-05', week: '2027-01-04' })).body;
  ok(lb.top.length === 1 && lb.top[0].name === 'Ben', 'an older app, which never asked, is not put on the public board');
  await api(B, 'me', { leaderboardOptIn: false });
  lb = (await api(A, 'leaderboard', { scope: 'global', period: 'today', day: '2027-01-05' })).body;
  ok(lb.top.length === 0, 'opting out removes the entry');
  process.env.SOCKET_AUTH_SECRET = 'test-secret';
  const tok = (await api(A, 'socket-token', {})).body.token.split('.');
  const claims = JSON.parse(Buffer.from(tok[0], 'base64url'));
  ok(claims.sub === A && claims.exp === now + 3600000 && tok[1] === require('crypto').createHmac('sha256', 'test-secret').update(tok[0]).digest('base64url'), 'socket token format matches the hub');
  Date.now = real;

  // socket module with a stand-in namespace
  const mod = await import(require('url').pathToFileURL(path.join(root, 'socket-server', 'module.mjs')).href);
  const sent = [], conns = [];
  const nsp = { on: (e, f) => conns.push(f), to: (room) => ({ emit: (ev, d) => sent.push({ room, ev, d }) }) };
  const hub = mod.register(nsp, {});
  const connect = (pid) => { const h = {}; const sk = { id: pid + Math.random(), data: { user: { id: pid } }, rooms: new Set(), join: (r) => sk.rooms.add(r), leave: (r) => sk.rooms.delete(r), on: (e, f) => { h[e] = f; }, emit: (ev, d) => sent.push({ room: 'self:' + pid, ev, d }), disconnect() {}, fire: (e, d) => h[e](d) }; conns[0](sk); return sk; };
  const C = 'c'.repeat(24);
  const sa = connect(A), sb = connect(B), sc = connect(C);
  sa.fire('ff:hello', { friendIds: [B], groupCode: 'ABC234' }); sb.fire('ff:hello', { friendIds: [A] }); sc.fire('ff:hello', { friendIds: [A] });
  sent.length = 0;
  sa.fire('ff:presence', { status: 'focusing', endAt: real() + 60000 });
  ok(sent.some((m) => m.room === 'user:' + B && m.ev === 'ff:presence'), 'a mutual friend sees presence');
  ok(!sent.some((m) => m.room === 'user:' + C), 'someone who only added you does not');
  ok(hub.stats().focusingNow === 1 && hub.stats().activeGroups === 1 && hub.stats().onlineUsers === 3, 'health numbers');
  sent.length = 0; sa.fire('disconnect');
  ok(hub.stats().focusingNow === 1 && !sent.some((m) => m.d.status === 'offline'), 'closing the app keeps a running session live');
  const again = connect(A); again.fire('ff:hello', { friendIds: [B] }); again.fire('ff:presence', { status: 'online' });
  sent.length = 0; again.fire('disconnect');
  ok(sent.some((m) => m.room === 'user:' + B && m.d.status === 'offline') && hub.stats().focusingNow === 0 && hub.stats().activeGroups === 0, 'disconnect cleans up and tells friends');
  sb.fire('disconnect'); sc.fire('disconnect');

  // the slot system
  const engine = src('plugins/engine');
  const { EXTENSIONS } = src('plugins/extensions/index');
  ok(EXTENSIONS.length === 18 && new Set(EXTENSIONS.map((e) => e.id)).size === 18, 'every plugin has its own extension');
  const fake = [
    { id: 'habits', kind: 'app', order: 20, slots: { 'home.cards': 'b' } }, { id: 'export', kind: 'app', order: 10, slots: { 'home.cards': 'a' } },
    { id: 'shield', kind: 'apk', slots: { 'home.cards': 'c' } },
  ];
  const ids = (slot, fullApp, on) => engine.resolveSlot(fake, slot, fullApp, (e) => on.includes(e.id)).map((e) => e.id).join();
  ok(ids('home.cards', true, ['habits', 'export', 'shield']) === 'export,habits,shield', 'slots are in order');
  ok(ids('home.cards', false, ['habits', 'export', 'shield']) === 'export,habits', 'Lite never resolves a companion app');
  ok(ids('home.cards', true, []) === '' && ids('tasks.header', true, ['habits']) === '', 'nothing enabled, nothing drawn');
  const inSlot = (slot, on) => engine.resolveSlot(EXTENSIONS, slot, full, (e) => on.includes(e.id)).map((e) => e.id);
  ok(inSlot('home.quickActions', ['rooms']).join() === 'rooms' && inSlot('more.rows', ['rooms']).join() === 'rooms', 'Study Room appears on Home and More when on');
  ok(!inSlot('home.quickActions', []).length && !inSlot('more.rows', []).length, 'and nowhere when off');
  ok(!actions.builtinOn('rooms', {}, { timers: false, wallpaper: false }) && actions.builtinOn('rooms', {}, { timers: false, wallpaper: false, social: true }), 'off for new users, kept on for someone already in Friends');
  ok(inSlot('focus.beforeStart', ['focusmodes']).join() === 'focusmodes' && !inSlot('focus.beforeStart', []).length, 'the mode bar follows the Focus Modes switch');
  ok(inSlot('shield.sections', ['shield', 'reels']).join() === (full ? 'shield,reels' : ''), 'Shield sections are Full only');
  ok(EXTENSIONS.filter((e) => e.page || e.onOpen).every((e) => e.slots['more.rows']), 'every plugin page has a row in More');
  ok(EXTENSIONS.every((e) => Object.keys(e.slots || {}).every((k) => engine.SLOTS.includes(k))), 'no plugin uses a slot that does not exist');

  // lifecycle
  const log = [];
  const life = engine.createLifecycle([
    { id: 'rooms', kind: 'app', hooks: { onMount: () => { log.push('mount'); return () => log.push('unmount'); }, onSessionStart: () => log.push('start'), onSessionEnd: (c) => log.push(c.completed ? 'done' : 'end') } },
    { id: 'habits', kind: 'app', hooks: { onMount: () => { throw new Error('broken'); }, onSessionStart: () => { throw new Error('broken'); } } },
    { id: 'shield', kind: 'apk', hooks: { onMount: () => { log.push('apk'); } } },
  ], false, () => false);
  life.sync(() => true); life.sync(() => true); life.session(true); life.session(true); life.session(false, true); life.sync(() => false);
  ok(log.join() === 'mount,start,done,unmount', 'mounts once, reports sessions, cleans up; a broken plugin and Lite apps do no harm');
  log.length = 0; life.session(true); life.sync((e) => e.id === 'rooms');
  ok(log.join() === 'mount,start', 'a plugin switched on mid-session is told about it');
  const screens = ['screens/HomeScreen', 'screens/FocusScreen', 'screens/ShieldScreen', 'screens/AnalyticsScreen', 'screens/MoreScreen'].map((f) => fs.readFileSync(path.join(root, 'src', f + '.tsx'), 'utf8'));
  ok(screens.every((x) => x.includes('<PluginSlot') && !/useBuiltin|SocialSheet/.test(x)), 'no screen hardcodes a plugin');

  // plugin settings and layout
  const code = [];
  const gather = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? gather(path.join(d, e.name)) : /\.tsx?$/.test(e.name) && code.push(fs.readFileSync(path.join(d, e.name), 'utf8'))));
  gather(path.join(root, 'src'));
  const keys = EXTENSIONS.flatMap((e) => (e.optionsSchema || []).map((f) => [e.id, f.key]));
  const dead = keys.filter(([id, key]) => !code.some((c) => c.includes(`useOption('${id}', '${key}'`)));
  ok(keys.length === 3 && !dead.length, `every plugin setting is used by its feature ${dead.join(' ')}`);
  ok(EXTENSIONS.every((e) => ['focus', 'study', 'system'].includes(e.category)), 'every plugin has a category');
  const everywhere = (slot) => engine.resolveSlot(EXTENSIONS, slot, true, () => true).map((e) => e.id).join();
  ok(everywhere('home.cards') === 'habits,revision,syllabus', 'Home cards keep their order');
  ok(everywhere('more.rows') === 'rooms,focusmodes,habits,parking,revision,syllabus,grayscale,pickups,timelock,wallpaper,widget,export,themes', 'More keeps its order');

  // saved data and every source file
  ok(fs.readFileSync(path.join(root, 'src', 'shield.ts'), 'utf8').includes('words: s.words'), 'blocked search words are saved');
  const all = [];
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.tsx?$/.test(e.name) && all.push(path.join(d, e.name))));
  walk(path.join(root, 'src')); all.push(path.join(root, 'App.tsx'));
  const broken = all.filter((f) => (ts.transpileModule(fs.readFileSync(f, 'utf8'), { fileName: f, reportDiagnostics: true, compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 } }).diagnostics || []).length);
  ok(!broken.length, `every app file parses ${broken.map((f) => path.basename(f)).join(' ')}`);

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
