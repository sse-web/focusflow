import React, { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { cachedIcon, loadIcon } from '../appIcons';
import { useTheme } from '../theme';

/** An installed app's own logo, with a plain placeholder while it loads or if the app is gone. */
export default function AppIcon({ pkg, size = 36 }: { pkg: string; size?: number }) {
  const t = useTheme();
  const [icon, setIcon] = useState({ pkg, uri: cachedIcon(pkg) });
  useEffect(() => {
    let live = true;
    void loadIcon(pkg).then((uri) => { if (live) setIcon({ pkg, uri }); });
    return () => { live = false; };
  }, [pkg]);
  // List rows are reused, so never show the previous row's logo.
  const uri = icon.pkg === pkg ? icon.uri : cachedIcon(pkg);
  const box = { width: size, height: size, borderRadius: size / 4 };
  if (uri) return <Image source={{ uri }} style={box} />;
  return (
    <View style={[box, { backgroundColor: t.primarySoft, alignItems: 'center', justifyContent: 'center' }]}>
      <Ionicons name="apps-outline" size={size * 0.55} color={t.primary} />
    </View>
  );
}
