import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useToast } from '../progressStore';
import { useTheme } from '../theme';

/** A banner that slides down from the top for a few seconds when something is unlocked. */
export default function AchievementToast() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast((s) => s.queue[0]);
  const y = useRef(new Animated.Value(-140)).current;

  useEffect(() => {
    if (!toast) return;
    Animated.timing(y, { toValue: 0, duration: 260, useNativeDriver: true }).start();
    const id = setTimeout(() => {
      Animated.timing(y, { toValue: -140, duration: 220, useNativeDriver: true }).start(() => useToast.getState().shift());
    }, 3500);
    return () => clearTimeout(id);
  }, [toast?.id]);

  if (!toast) return null;
  return (
    <Animated.View pointerEvents="none" accessibilityLiveRegion="polite"
      style={[styles.wrap, { top: insets.top + 8, transform: [{ translateY: y }], backgroundColor: t.card, borderColor: t.primary }]}>
      <View style={[styles.icon, { backgroundColor: t.primarySoft }]}><Ionicons name={toast.icon as never} size={22} color={t.primary} /></View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.muted, fontSize: 12, fontWeight: '600', letterSpacing: 0.5 }}>{toast.title.toUpperCase()}</Text>
        <Text style={{ color: t.text, fontSize: 16, fontWeight: '700', marginTop: 1 }}>{toast.body}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, borderWidth: 1, elevation: 8, zIndex: 50 },
  icon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
