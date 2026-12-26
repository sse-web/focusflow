import AppIcon from './AppIcon';
import React, { useEffect, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { FocusGuard } from '../../modules/focus-guard';
import { useBlockEvents } from '../insights';
import { useShield } from '../shield';
import { R, useTheme } from '../theme';
import { focusActive, useTimer } from '../timer';
import { useUnlock } from '../unlock';

const PHRASE = 'I choose to get distracted';
const WAIT = 10;

/** Opened from the block screen's "Need it? Unlock" link. Adds a small delay or a typed phrase before letting an app through. */
export default function UnlockSheet() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const target = useUnlock((s) => s.target);
  const close = useUnlock((s) => s.close);
  const sh = useShield();
  const tm = useTimer();
  const events = useBlockEvents();
  const [left, setLeft] = useState(WAIT);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => { setLeft(WAIT); setText(''); setErr(''); }, [target?.pkg]);
  useEffect(() => {
    if (!target || sh.unlockMode !== 'wait') return;
    const id = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    return () => clearInterval(id);
  }, [target?.pkg, sh.unlockMode]);

  if (!target) return null;
  const locked = sh.strict && focusActive(tm);
  const off = sh.unlockMode === 'off';
  const startOfDay = new Date().setHours(0, 0, 0, 0);
  const tries = events.filter((e) => e.p === target.pkg && e.t >= startOfDay).length;
  const phraseOk = text.trim().toLowerCase().replace(/[.!]+$/, '') === PHRASE.toLowerCase();
  const ready = !locked && !off && (sh.unlockMode === 'wait' ? left === 0 : phraseOk);

  const unlock = () => {
    if (FocusGuard.grantUnlock(target.pkg, sh.unlockMinutes)) { sh.logUnlock(target.pkg); FocusGuard.launchApp(target.pkg); close(); }
    else setErr('Could not unlock. Strict mode or Shield settings may be blocking it.');
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={close}>
      <View style={styles.scrim}>
        <View style={[styles.sheet, { backgroundColor: t.bg, paddingBottom: 24 + insets.bottom }]}>
          <AppIcon pkg={target.pkg} size={48} />
          <Text style={{ color: t.text, fontSize: 22, fontWeight: '700', letterSpacing: -0.3 }}>Unlock {target.app}?</Text>
          {tries > 0 ? <Text style={{ color: t.muted, marginTop: 6 }}>You have tried to open it {tries} time{tries === 1 ? '' : 's'} today.</Text> : null}

          {locked ? (
            <Text style={[styles.note, { color: t.warn }]}>Strict mode is on, so apps can't be unlocked until your focus session ends.</Text>
          ) : off ? (
            <Text style={[styles.note, { color: t.muted }]}>Unlocking is turned off. You can change this in the Shield tab.</Text>
          ) : sh.unlockMode === 'wait' ? (
            <Text style={[styles.note, { color: t.muted }]}>Take a breath. {left > 0 ? `You can unlock in ${left} second${left === 1 ? '' : 's'}.` : 'Do you still need it?'}</Text>
          ) : (
            <>
              <Text style={[styles.note, { color: t.muted }]}>Type this to continue:</Text>
              <Text style={{ color: t.primary, fontWeight: '700', marginTop: 4 }}>{PHRASE}</Text>
              <TextInput value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} placeholder="Type the phrase" placeholderTextColor={t.muted}
                style={[styles.input, { backgroundColor: t.card, borderColor: t.border, color: t.text }]} />
            </>
          )}

          {err ? <Text style={{ color: t.danger, marginTop: 10 }}>{err}</Text> : null}

          <Pressable disabled={!ready} onPress={unlock} accessibilityRole="button" style={[styles.primary, { backgroundColor: t.primary, opacity: ready ? 1 : 0.4 }]}>
            <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>
              {sh.unlockMode === 'wait' && left > 0 && !locked && !off ? `Wait ${left}s` : `Unlock for ${sh.unlockMinutes} min`}
            </Text>
          </Pressable>
          <Pressable onPress={close} style={{ alignItems: 'center', paddingVertical: 14 }}><Text style={{ color: t.text, fontWeight: '600' }}>Stay focused</Text></Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, paddingBottom: 30 },
  note: { fontSize: 15, lineHeight: 22, marginTop: 14 },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, marginTop: 12 },
  primary: { height: 54, borderRadius: R.button - 2, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
});
