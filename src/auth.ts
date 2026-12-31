import { create } from 'zustand';
import * as AuthSession from 'expo-auth-session';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Sign-in with SSE Account (OpenID Connect, authorization code + PKCE).
 * The client secret is NOT in the app: token requests go to our own proxy (see token-proxy/), which adds it.
 * Both values below are read at build time (GitHub repository variables SSE_CLIENT_ID and TOKEN_PROXY_URL).
 */
const BASE = 'https://sse-account.vercel.app/api/auth';
export const CLIENT_ID = process.env.EXPO_PUBLIC_SSE_CLIENT_ID ?? '';
export const PROXY_URL = process.env.EXPO_PUBLIC_TOKEN_PROXY_URL ?? '';
export const REDIRECT = 'sse.world.focusflow:/oauth2redirect';
export const SCOPES = ['openid', 'profile', 'email', 'offline_access'];
export const authConfigured = !!CLIENT_ID && !!PROXY_URL;

export const discovery: AuthSession.DiscoveryDocument = {
  authorizationEndpoint: `${BASE}/oauth2/authorize`,
  tokenEndpoint: PROXY_URL,
};

export interface Profile { name: string; email: string }
interface AuthState { profile: Profile | null; error: string | null; busy: boolean; set: (p: Partial<Pick<AuthState, 'profile' | 'error' | 'busy'>>) => void }
export const useAuth = create<AuthState>((set) => ({ profile: null, error: null, busy: false, set: (p) => set(p) }));

const K = { access: 'sse_access', refresh: 'sse_refresh', exp: 'sse_exp', profile: 'sse_profile' };
/**
 * Private app-sandbox mirror in AsyncStorage so sign-in survives in-place APK updates even on Android OEMs
 * where Keystore / EncryptedSharedPreferences invalidates SecureStore keys after an upgrade.
 */
const BACKUP_KEY = 'focusflow-auth-session';

interface StoredSession {
  access?: string | null;
  refresh?: string | null;
  exp?: number;
  profile?: Profile | null;
}

async function readBackup(): Promise<StoredSession> {
  try {
    const raw = await AsyncStorage.getItem(BACKUP_KEY);
    return raw ? (JSON.parse(raw) as StoredSession) : {};
  } catch {
    return {};
  }
}

async function writeBackup(patch: StoredSession): Promise<void> {
  try {
    const prev = await readBackup();
    const next: StoredSession = { ...prev, ...patch };
    await AsyncStorage.setItem(BACKUP_KEY, JSON.stringify(next));
  } catch { /* ignore storage errors */ }
}

async function safeSecureGet(key: string): Promise<string | null> {
  try { return await SecureStore.getItemAsync(key); } catch { return null; }
}

async function safeSecureSet(key: string, value: string): Promise<void> {
  try { await SecureStore.setItemAsync(key, value); } catch { /* keystore unavailable */ }
}

/** Reads session from SecureStore first, transparently recovering from the AsyncStorage mirror if SecureStore lost keys on update. */
async function readSession(): Promise<StoredSession> {
  const [sAccess, sRefresh, sExp, sProfile, backup] = await Promise.all([
    safeSecureGet(K.access),
    safeSecureGet(K.refresh),
    safeSecureGet(K.exp),
    safeSecureGet(K.profile),
    readBackup(),
  ]);
  let parsedProfile: Profile | null = null;
  if (sProfile) {
    try { parsedProfile = JSON.parse(sProfile) as Profile; } catch { parsedProfile = null; }
  }
  const access = sAccess || backup.access || null;
  const refresh = sRefresh || backup.refresh || null;
  const exp = Number(sExp ?? 0) || Number(backup.exp ?? 0);
  const profile = parsedProfile || backup.profile || null;

  // Re-seed SecureStore if we recovered tokens from the update-safe backup.
  if (!sRefresh && backup.refresh) void safeSecureSet(K.refresh, backup.refresh);
  if (!sAccess && backup.access) void safeSecureSet(K.access, backup.access);
  if (!sExp && backup.exp) void safeSecureSet(K.exp, String(backup.exp));
  if (!sProfile && backup.profile) void safeSecureSet(K.profile, JSON.stringify(backup.profile));

  return { access, refresh, exp, profile };
}

export async function saveTokens(t: AuthSession.TokenResponse, fallbackRefresh?: string | null) {
  const refresh = t.refreshToken ?? fallbackRefresh ?? null;
  const exp = (t.issuedAt + (t.expiresIn ?? 3600)) * 1000;
  await Promise.all([
    safeSecureSet(K.access, t.accessToken),
    refresh ? safeSecureSet(K.refresh, refresh) : Promise.resolve(),
    safeSecureSet(K.exp, String(exp)),
    writeBackup({ access: t.accessToken, ...(refresh ? { refresh } : {}), exp }),
  ]);
}

export async function signOut() {
  await Promise.all([
    ...Object.values(K).map((k) => SecureStore.deleteItemAsync(k).catch(() => {})),
    AsyncStorage.removeItem(BACKUP_KEY).catch(() => {}),
  ]);
  useAuth.getState().set({ profile: null, error: null });
}

/** A valid access token for calling an API, refreshed through the proxy when it is about to expire. */
// One refresh at a time: the server rotates refresh tokens, and sending an old one again ends the sign-in.
let pending: Promise<string | null> | null = null;
export function getAccessToken(): Promise<string | null> {
  return (pending ??= readOrRefresh().finally(() => { pending = null; }));
}

async function readOrRefresh(): Promise<string | null> {
  const sess = await readSession();
  if (sess.access && Date.now() < (sess.exp ?? 0) - 60_000) return sess.access;
  const refresh = sess.refresh;
  if (!refresh) return null;
  try {
    const t = await AuthSession.refreshAsync({ clientId: CLIENT_ID, refreshToken: refresh }, discovery);
    await saveTokens(t, refresh);
    return t.accessToken;
  } catch (e) {
    if ((e as { code?: string })?.code === 'invalid_grant') {
      // Only clear session if no newer refresh token was saved concurrently.
      const latest = await readSession();
      if (!latest.refresh || latest.refresh === refresh) await signOut();
    }
    return null; // offline or temporary error: keep the session
  }
}

export async function refreshProfile() {
  const token = await getAccessToken();
  if (!token) return;
  try {
    const r = await fetch(`${BASE}/oauth2/userinfo`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) return;
    const j = await r.json();
    const p: Profile = { name: j.name || j.given_name || 'Student', email: j.email || '' };
    await Promise.all([
      safeSecureSet(K.profile, JSON.stringify(p)),
      writeBackup({ profile: p }),
    ]);
    useAuth.getState().set({ profile: p });
  } catch { /* keep what we have */ }
}

/** Restores a previous sign-in when the app starts (including right after an in-place app update). */
export async function loadSession() {
  try {
    const sess = await readSession();
    const hasValidAccess = Boolean(sess.access && Date.now() < (sess.exp ?? 0));
    if (sess.refresh || hasValidAccess) {
      useAuth.getState().set({ profile: sess.profile ?? { name: 'Signed in', email: '' } });
      void refreshProfile();
    }
  } catch { /* storage unavailable */ }
}
