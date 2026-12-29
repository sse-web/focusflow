import { create } from 'zustand';
import * as AuthSession from 'expo-auth-session';
import * as SecureStore from 'expo-secure-store';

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

export async function saveTokens(t: AuthSession.TokenResponse, fallbackRefresh?: string | null) {
  await SecureStore.setItemAsync(K.access, t.accessToken);
  const refresh = t.refreshToken ?? fallbackRefresh;
  if (refresh) await SecureStore.setItemAsync(K.refresh, refresh);
  await SecureStore.setItemAsync(K.exp, String((t.issuedAt + (t.expiresIn ?? 3600)) * 1000));
}

export async function signOut() {
  await Promise.all(Object.values(K).map((k) => SecureStore.deleteItemAsync(k).catch(() => {})));
  useAuth.getState().set({ profile: null, error: null });
}

/** A valid access token for calling an API, refreshed through the proxy when it is about to expire. */
// One refresh at a time: the server rotates refresh tokens, and sending an old one again ends the sign-in.
let pending: Promise<string | null> | null = null;
export function getAccessToken(): Promise<string | null> {
  return (pending ??= readOrRefresh().finally(() => { pending = null; }));
}

async function readOrRefresh(): Promise<string | null> {
  const access = await SecureStore.getItemAsync(K.access);
  const exp = Number((await SecureStore.getItemAsync(K.exp)) ?? 0);
  if (access && Date.now() < exp - 60_000) return access;
  const refresh = await SecureStore.getItemAsync(K.refresh);
  if (!refresh) return null;
  try {
    const t = await AuthSession.refreshAsync({ clientId: CLIENT_ID, refreshToken: refresh }, discovery);
    await saveTokens(t, refresh);
    return t.accessToken;
  } catch (e) {
    if ((e as { code?: string })?.code === 'invalid_grant') await signOut(); // session was revoked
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
    await SecureStore.setItemAsync(K.profile, JSON.stringify(p));
    useAuth.getState().set({ profile: p });
  } catch { /* keep what we have */ }
}

/** Restores a previous sign-in when the app starts. */
export async function loadSession() {
  try {
    const [raw, refresh] = await Promise.all([SecureStore.getItemAsync(K.profile), SecureStore.getItemAsync(K.refresh)]);
    if (refresh) useAuth.getState().set({ profile: raw ? JSON.parse(raw) : { name: 'Signed in', email: '' } });
    if (refresh) void refreshProfile();
  } catch { /* secure storage unavailable */ }
}
