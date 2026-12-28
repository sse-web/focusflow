import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
const ICONS: Record<string, IconName> = {
  Home: 'home',
  Tasks: 'checkbox',
  Focus: 'timer',
  Shield: 'shield-checkmark',
  More: 'grid',
};

/** Floating Obsidian & Indigo pill dock used when FocusFlow 4.0 Beta UI is active. */
export default function BetaTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(12, insets.bottom + 8) }]}>
      <View style={[styles.dock, { backgroundColor: t.card, borderColor: t.border }]}>
        {state.routes.map((route, idx) => {
          const focused = state.index === idx;
          const opts = descriptors[route.key].options;
          const label = typeof opts.title === 'string' ? opts.title : route.name;
          const base = ICONS[route.name] ?? 'ellipse';
          const icon = (focused ? base : `${base}-outline`) as IconName;

          const onPress = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="button"
              accessibilityState={focused ? { selected: true } : {}}
              accessibilityLabel={label}
              style={[styles.item, focused && { backgroundColor: t.primarySoft }]}
            >
              <Ionicons name={icon} size={20} color={focused ? t.primary : t.muted} />
              <Text numberOfLines={1} style={{ color: focused ? t.primary : t.muted, fontSize: 10.5, fontWeight: focused ? '800' : '600', marginTop: 2 }}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    borderWidth: 1,
    borderRadius: 28,
    padding: 6,
    gap: 4,
    elevation: 14,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, borderRadius: 22 },
});
