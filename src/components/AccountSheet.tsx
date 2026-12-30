import React, { useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '../i18n';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { CLIENT_ID, REDIRECT, SCOPES, authConfigured, discovery, refreshProfile, saveTokens, signOut, useAuth } from '../auth';
import { useTheme } from '../theme';

WebBrowser.maybeCompleteAuthSession();

export default function AccountSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const tr = useT();
  const { profile, error, busy, set } = useAuth();
  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    { clientId: CLIENT_ID || 'unset', redirectUri: REDIRECT, scopes: SCOPES, usePKCE: true, prompt: AuthSession.Prompt.SelectAccount },
    discovery
  );

  useEffect(() => {
    if (!response) return;
    if (response.type === 'error') { set({ busy: false, error: response.error?.description ?? response.params?.error_description ?? 'Sign-in failed' }); return; }
    if (response.type !== 'success' || !request?.codeVerifier) { set({ busy: false }); return; }
    (async () => {
      try {
        const tokens = await AuthSession.exchangeCodeAsync(
          { clientId: CLIENT_ID, code: response.params.code, redirectUri: REDIRECT, extraParams: { code_verifier: request.codeVerifier! } },
          discovery
        );
        await saveTokens(tokens);
        set({ profile: { name: 'Signed in', email: '' }, busy: false, error: null });
        await refreshProfile();
      } catch (e) {
        set({ busy: false, error: `${(e as Error).message || 'Sign-in failed'}. Check that the token proxy is deployed and the redirect is registered.` });
      }
    })();
  }, [response]);

  const start = () => { set({ busy: true, error: null }); void promptAsync(); };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <View style={[styles.sheet, { backgroundColor: t.bg, paddingBottom: 24 + insets.bottom }]}>
          <View style={styles.head}>
            <Text style={{ color: t.text, fontSize: 20, fontWeight: '700' }}>{tr('acc.title')}</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close"><Ionicons name="close" size={24} color={t.muted} /></Pressable>
          </View>

          {profile ? (
            <>
              <View style={[styles.card, { backgroundColor: t.card, borderColor: t.border }]}>
                <View style={[styles.avatar, { backgroundColor: t.primary }]}>
                  <Text style={{ color: t.onPrimary, fontSize: 22, fontWeight: '800' }}>{(profile.name[0] ?? 'S').toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: t.text, fontWeight: '700' }}>{profile.name}</Text>
                  {profile.email ? <Text style={{ color: t.muted, fontSize: 13 }}>{profile.email}</Text> : null}
                </View>
              </View>
              <Text style={{ color: t.muted, fontSize: 13, marginVertical: 10 }}>{tr('acc.out')}</Text>
              <Pressable onPress={() => signOut()} style={[styles.btn, { borderWidth: 1, borderColor: t.border }]}><Text style={{ color: t.text, fontWeight: '600' }}>{tr('acc.signout')}</Text></Pressable>
            </>
          ) : (
            <>
              <Text style={{ color: t.muted, marginBottom: 12 }}>{tr('acc.in')}</Text>
              {!authConfigured ? (
                <View style={[styles.card, { backgroundColor: t.card, borderColor: t.border }]}>
                  <Text style={{ color: t.text, flex: 1 }}>Sign-in isn't set up in this build. Add the repository variables SSE_CLIENT_ID and TOKEN_PROXY_URL on GitHub and build again.</Text>
                </View>
              ) : null}
              <Pressable
                onPress={start} disabled={!authConfigured || !request || busy}
                style={[styles.btn, { backgroundColor: t.primary, opacity: !authConfigured || !request || busy ? 0.5 : 1, marginTop: 12 }]}
              >
                <Text style={{ color: t.onPrimary, fontWeight: '800' }}>{busy ? '…' : tr('acc.signin')}</Text>
              </Pressable>
              {error ? <Text style={{ color: t.danger, marginTop: 10, fontSize: 13 }}>{error}</Text> : null}
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, paddingBottom: 28 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  card: { borderWidth: 1, borderRadius: 20, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  btn: { borderRadius: 11, paddingVertical: 13, alignItems: 'center' },
});
