import React, { useState } from 'react';
import { Modal, Pressable, Text, TextInput, View } from 'react-native';
import { PROXY_URL, getAccessToken } from '../auth';
import { useShield } from '../shield';
import { useTheme } from '../theme';
import { useTimer } from '../timer';
import { FocusGuard } from '../../modules/focus-guard';

const ERRORS: Record<string, string> = {
  wrong_code: 'That code is not right.', expired: 'The code expired. Send a new one.', rate_limited: 'Too many tries. Wait 10 minutes.',
  unauthorized: 'Sign in to get a code.', no_email: 'Your account has no email address.', server_not_configured: 'Email is not set up on the server yet.',
};

async function call(action: 'send' | 'verify', body: unknown) {
  const token = await getAccessToken();
  if (!token) throw new Error(ERRORS.unauthorized);
  const r = await fetch(`${PROXY_URL.replace(/\/+$/, '')}/otp/${action}`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(ERRORS[(j as { error?: string }).error ?? ''] ?? 'Could not reach the server.'); }
}

/** Shown during a strict session: an emailed 6-digit code allows uninstalling until the session ends. */
export default function UninstallCode() {
  const t = useTheme();
  const strict = useShield((s) => s.strict);
  const okUntil = useShield((s) => s.uninstallOkUntil);
  const tm = useTimer();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  if (!strict || !tm.running || tm.mode !== 'focus' || tm.over) return null;
  if (okUntil >= tm.endAt) return <Text style={{ color: t.muted, textAlign: 'center', fontSize: 12 }}>Uninstall is allowed until this session ends.</Text>;

  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    try { await job(); } catch (e) { setNote((e as Error).message); }
    setBusy(false);
  };
  const button = (label: string, onPress: () => void, off?: boolean) => (
    <Pressable onPress={onPress} disabled={busy || off} style={{ backgroundColor: t.primary, borderRadius: 24, padding: 14, alignItems: 'center', opacity: busy || off ? 0.5 : 1 }}>
      <Text style={{ color: t.onPrimary, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );

  return (
    <>
      <Pressable onPress={() => setOpen(true)} hitSlop={10}><Text style={{ color: t.muted, textAlign: 'center', fontSize: 12, padding: 6 }}>Need to uninstall? Get a code</Text></Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.7)' }}>
          <View style={{ backgroundColor: t.card, borderRadius: 24, padding: 20, gap: 12 }}>
            <Text style={{ color: t.text, fontWeight: '800', fontSize: 18 }}>Uninstall code</Text>
            <Text style={{ color: t.muted }}>{note || 'We will email a 6-digit code to your account.'}</Text>
            {button('Email me a code', () => { void run(async () => { await call('send', {}); setNote('Code sent. Check your email. It lasts 10 minutes.'); }); })}
            <TextInput value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} placeholder="6-digit code" placeholderTextColor={t.muted}
              style={{ color: t.text, borderColor: t.border, borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 20, textAlign: 'center' }} />
            {button('Confirm', () => { void run(async () => { await call('verify', { code }); FocusGuard.removeDeviceAdmin(); useShield.getState().update({ uninstallOkUntil: tm.endAt }); setOpen(false); }); }, code.length !== 6)}
            <Pressable onPress={() => setOpen(false)}><Text style={{ color: t.primary, textAlign: 'center', padding: 6 }}>Keep focusing</Text></Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}
