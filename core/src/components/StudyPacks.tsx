import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { fetchPacks, installPack, removePack, usePacks, type Pack } from '../plugins/packs';
import Chip from './Chip';

/** Ready-made study word lists. Tap to add one to your words, tap again to take it out. */
export default function StudyPacks({ locked }: { locked: boolean }) {
  const [packs, setPacks] = useState<Pack[]>([]);
  const installed = usePacks((s) => s.installed);
  useEffect(() => { fetchPacks().then((p) => setPacks(p.filter((x) => x.type === 'study'))).catch(() => {}); }, []);
  const toggle = (p: Pack) => { if (installed[p.id]) removePack(p.id); else void installPack(p).catch(() => {}); };
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }}>
      {packs.map((p) => <Chip key={p.id} label={p.name} selected={!!installed[p.id]} disabled={locked} onPress={() => toggle(p)} />)}
    </View>
  );
}
