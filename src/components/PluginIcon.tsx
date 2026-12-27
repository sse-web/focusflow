import React from 'react';
import { Image, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { PluginId } from '../plugins/registry';
import { useTheme } from '../theme';

const ICONS: Record<PluginId, React.ComponentProps<typeof Ionicons>['name']> = {
  timelock: 'hourglass', widget: 'add-circle', wallpaper: 'image', languages: 'globe', sounds: 'pulse', shield: 'shield-checkmark', reels: 'film', quiet: 'notifications-off', focusmodes: 'timer', syllabus: 'list', habits: 'checkbox', revision: 'school', rooms: 'people',
  parking: 'bookmark', pickups: 'phone-portrait', export: 'download', themes: 'color-palette', grayscale: 'contrast',
};

/** The feature's own symbol, with a small FocusFlow logo in the bottom-right corner. */
export default function PluginIcon({ id, size = 44 }: { id: PluginId; size?: number }) {
  const t = useTheme();
  const badge = size * 0.42;
  return (
    <View style={{ width: size, height: size }}>
      <View style={{ width: size, height: size, borderRadius: size * 0.28, backgroundColor: t.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={ICONS[id]} size={size * 0.52} color={t.primary} />
      </View>
      <Image source={require('../../assets/icon.png')} style={{ position: 'absolute', right: -3, bottom: -3, width: badge, height: badge, borderRadius: badge * 0.3, borderWidth: 1.5, borderColor: t.card }} />
    </View>
  );
}
