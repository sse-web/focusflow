import React from 'react';
import { Text, View } from 'react-native';
import { AddRow } from '../extras/ui';
import { useShield } from '../shield';
import { useTheme } from '../theme';
import Chip from './Chip';

/** Words that block a search or address while the Shield is on. Removing one is locked during strict sessions. */
export default function KeywordSection({ locked }: { locked: boolean }) {
  const t = useTheme();
  const words = useShield((s) => s.words);
  const update = useShield((s) => s.update);
  return (
    <View style={{ marginTop: 18 }}>
      <Text style={{ color: t.muted, fontWeight: '700', fontSize: 12, letterSpacing: 1 }}>BLOCKED SEARCH WORDS</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }}>
        {words.map((w) => <Chip key={w} label={`${w} ✕`} selected disabled={locked} onPress={() => update({ words: words.filter((x) => x !== w) })} />)}
      </View>
      <AddRow placeholder="A word or subreddit, e.g. r/memes" onAdd={(w) => { const v = w.toLowerCase(); if (v.length >= 3 && !words.includes(v)) update({ words: [...words, v].slice(0, 100) }); }} />
    </View>
  );
}
