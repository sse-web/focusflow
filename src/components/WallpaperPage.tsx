import React, { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { useT } from '../i18n';
import { useStudy } from '../study';
import { R, useTheme } from '../theme';
import ExamsSheet from './ExamsSheet';
import FullSheet from './FullSheet';
import WallpaperSheet from './WallpaperSheet';

/** The Exam Wallpaper plugin's page. With no exam yet it leads to adding one. */
export default function WallpaperPage({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const tr = useT();
  const exams = useStudy((s) => s.exams);
  const saved = useStudy((s) => s.wallpaper);
  const [adding, setAdding] = useState(false);
  const exam = exams.find((e) => e.id === saved?.examId) ?? exams[0];
  if (exam && !adding) return <WallpaperSheet exam={exam} onClose={onClose} />;
  return (
    <FullSheet title={tr('wp.title')} onClose={onClose}>
      <Text style={{ color: t.muted, lineHeight: 21 }}>{tr('hub.needExam')}</Text>
      <Pressable onPress={() => setAdding(true)} accessibilityRole="button" style={{ backgroundColor: t.primary, borderRadius: R.card, padding: 16, marginTop: 20, alignItems: 'center' }}>
        <Text style={{ color: t.onPrimary, fontWeight: '700' }}>{tr('exam.title')}</Text>
      </Pressable>
      {adding ? <ExamsSheet onClose={() => setAdding(false)} /> : null}
    </FullSheet>
  );
}
