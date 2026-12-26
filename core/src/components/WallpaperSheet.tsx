import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { FocusGuard } from '../../modules/focus-guard';
import { useT } from '../i18n';
import { fetchPacks, installPack, usePacks, type Pack } from '../plugins/packs';
import type { Exam } from '../plan';
import { useStudy, type WallpaperCfg, type WallpaperPos } from '../study';
import { R, useTheme } from '../theme';
import { defaultWallpaper, nativeConfig } from '../wallpaper';
import Chip from './Chip';
import FullSheet from './FullSheet';
import Segmented from './Segmented';

const POSITIONS: WallpaperPos[][] = [['tl', 'tc', 'tr'], ['ml', 'mc', 'mr'], ['bl', 'bc', 'br']];

/** Sets the exam countdown as the phone's wallpaper: a default picture or the user's own photo, updated every day. */
export default function WallpaperSheet({ exam, onClose }: { exam: Exam; onClose: () => void }): React.ReactElement {
  const t = useTheme();
  const tr = useT();
  const saved = useStudy((s) => s.wallpaper);
  const setSaved = useStudy((s) => s.setWallpaper);
  const [cfg, setCfg] = useState<WallpaperCfg>(() => (saved && (saved.examIds ?? [saved.examId]).includes(exam.id)
    ? { ...saved, examIds: saved.examIds ?? [saved.examId], layout: saved.layout ?? 'single' } : defaultWallpaper(exam.id)));
  const exams = useStudy((s) => s.exams);
  const installed = usePacks((s) => s.installed);
  const [online, setOnline] = useState<Pack[]>([]);
  useEffect(() => { fetchPacks().then(setOnline).catch(() => {}); }, []);
  // Downloaded themes work offline; the rest come from the list.
  const themes = [...Object.values(installed).map((x) => x.pack), ...online.filter((p) => !installed[p.id])].filter((p) => p.type === 'theme');
  const applyTheme = async (p: Pack) => {
    try { if (!installed[p.id]) await installPack(p); up({ theme: { id: p.id, colors: p.colors!, accent: p.accent! } }); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
  };
  const [preview, setPreview] = useState<string | null>(null);
  const [ratio, setRatio] = useState(2.1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const up = (p: Partial<WallpaperCfg>): void => { setCfg((c) => ({ ...c, ...p })); setMsg(null); };
  const json = useMemo(() => nativeConfig(exams, cfg), [exams, cfg, tr]);
  const on = !!saved && (saved.examIds ?? [saved.examId]).includes(exam.id);
  // Tapping adds an exam at the end, so the order of tapping is the order on the wallpaper.
  const toggleExam = (id: string): void => {
    const has = cfg.examIds.includes(id);
    if (has && cfg.examIds.length === 1) return;
    const examIds = has ? cfg.examIds.filter((x) => x !== id) : [...cfg.examIds, id].slice(0, 6);
    up({ examIds, examId: examIds.includes(cfg.examId) ? cfg.examId : examIds[0] });
  };
  const card = { backgroundColor: t.card, borderColor: t.border };

  // The preview is drawn by the same native code that makes the wallpaper, so it matches.
  useEffect(() => {
    let alive = true;
    const id = setTimeout((): void => {
      FocusGuard.renderCountdownPreview(json).then((p) => { if (alive && p) setPreview('file://' + p); }).catch(() => {});
    }, 250);
    return () => { alive = false; clearTimeout(id); };
  }, [json]);

  const pick = async (): Promise<void> => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] as never, quality: 1 });
      if (res.canceled || !res.assets?.[0]?.uri) return;
      setBusy(true);
      const path = await FocusGuard.importImage(res.assets[0].uri);
      up({ bg: 'photo', image: path });
    } catch (e) { setMsg({ ok: false, text: tr('wp.photoErr') + ' ' + ((e as Error).message ?? '') }); }
    finally { setBusy(false); }
  };

  const apply = async (): Promise<void> => {
    setBusy(true); setMsg(null);
    try {
      setSaved(cfg);
      const err = await FocusGuard.setCountdownWallpaper(json);
      setMsg(err ? { ok: false, text: tr('wp.error').replace('{m}', err) } : { ok: true, text: tr('wp.done') });
    } catch (e) { setMsg({ ok: false, text: tr('wp.error').replace('{m}', (e as Error).message ?? '') }); }
    finally { setBusy(false); }
  };

  const remove = (): void => { FocusGuard.clearCountdownWallpaper(); setSaved(null); onClose(); };
  const Label = ({ text }: { text: string }): React.ReactElement => <Text style={[styles.label, { color: t.muted }]}>{text}</Text>;
  const Toggle = ({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }): React.ReactElement => (
    <View style={styles.toggle}><Text style={{ color: t.text, flex: 1, fontSize: 15.5 }}>{label}</Text><Switch value={value} onValueChange={onChange} trackColor={{ true: t.primary }} /></View>
  );

  return (
    <FullSheet title={tr('wp.title')} onClose={onClose}>
      <Text style={{ color: t.muted, lineHeight: 21 }}>{tr('wp.intro').replace('{name}', exam.name)}</Text>

      <View style={[styles.previewBox, card]}>
        {preview
          ? <Image source={{ uri: preview }} style={{ width: 200, height: 200 * ratio, borderRadius: 18 }} resizeMode="cover"
              onLoad={(e) => { const s = e.nativeEvent.source; if (s?.width) setRatio(s.height / s.width); }} accessibilityLabel={tr('wp.title')} />
          : <ActivityIndicator color={t.primary} style={{ margin: 60 }} />}
      </View>

      <Label text={tr('wp.exams')} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {exams.map((e) => {
          const n = cfg.examIds.indexOf(e.id);
          return <Chip key={e.id} label={n >= 0 ? `${n + 1}. ${e.name}` : e.name} selected={n >= 0} onPress={() => toggleExam(e.id)} />;
        })}
      </View>
      <Segmented items={[{ key: 'single', label: tr('wp.single') }, { key: 'all', label: tr('wp.all') }]} value={cfg.layout} onChange={(k) => up({ layout: k })} />
      {cfg.layout === 'single' && cfg.examIds.length > 1 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>
          {cfg.examIds.map((id) => <Chip key={id} label={exams.find((e) => e.id === id)?.name ?? ''} selected={cfg.examId === id} onPress={() => up({ examId: id })} />)}
        </View>
      ) : null}

      <Label text={tr('wp.bg')} />
      <Segmented items={[{ key: 'default', label: tr('wp.bg.default') }, { key: 'photo', label: tr('wp.bg.photo') }]} value={cfg.bg}
        onChange={(k) => { if (k === 'photo' && !cfg.image) void pick(); else up({ bg: k }); }} />
      {cfg.bg === 'photo' ? (
        <Pressable onPress={(): void => { void pick(); }} accessibilityRole="button" style={[styles.soft, { backgroundColor: t.primarySoft }]}>
          <Ionicons name="image-outline" size={20} color={t.primary} />
          <Text style={{ color: t.primary, fontWeight: '700' }}>{cfg.image ? tr('wp.change') : tr('wp.pick')}</Text>
        </Pressable>
      ) : null}

      {cfg.bg === 'default' && themes.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>
          <Chip label="FocusFlow" selected={!cfg.theme} onPress={() => up({ theme: null })} />
          {themes.map((p) => <Chip key={p.id} label={installed[p.id] ? p.name : `${p.name} · ${tr('hub.download')}`} selected={cfg.theme?.id === p.id} onPress={() => { void applyTheme(p); }} />)}
        </View>
      ) : null}

      <Label text={tr('wp.pos')} />
      <View style={[styles.grid, card]}>
        {POSITIONS.map((row, r) => (
          <View key={r} style={styles.gridRow}>
            {row.map((p, c) => {
              const sel = cfg.pos === p;
              return (
                <Pressable key={p} onPress={() => up({ pos: p })} accessibilityRole="button" accessibilityState={{ selected: sel }}
                  accessibilityLabel={`${tr((['wp.pos.top', 'wp.pos.middle', 'wp.pos.bottom'] as const)[r])}, ${tr((['wp.pos.left', 'wp.pos.center', 'wp.pos.right'] as const)[c])}`}
                  style={[styles.cell, { borderColor: sel ? t.primary : t.border, backgroundColor: sel ? t.primarySoft : 'transparent' }]}>
                  <View style={{ width: sel ? 16 : 8, height: sel ? 16 : 8, borderRadius: 8, backgroundColor: sel ? t.primary : t.muted }} />
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <Label text={tr('wp.size')} />
      <Segmented items={[{ key: 'small', label: tr('wp.small') }, { key: 'medium', label: tr('wp.medium') }, { key: 'large', label: tr('wp.large') }]} value={cfg.size} onChange={(k) => up({ size: k })} />

      <Label text={tr('wp.show')} />
      <View style={[styles.group, card]}>
        <Toggle label={tr('wp.showName')} value={cfg.showName} onChange={(v) => up({ showName: v })} />
        <Toggle label={tr('wp.showDate')} value={cfg.showDate} onChange={(v) => up({ showDate: v })} />
        <Toggle label={tr('wp.showRing')} value={cfg.showRing} onChange={(v) => up({ showRing: v })} />
      </View>

      <Label text={tr('wp.target')} />
      <Segmented items={[{ key: 'home', label: tr('wp.home') }, { key: 'lock', label: tr('wp.lock') }, { key: 'both', label: tr('wp.both') }]} value={cfg.target} onChange={(k) => up({ target: k })} />

      <View style={[styles.group, card, { marginTop: 18 }]}>
        <Toggle label={tr('wp.auto')} value={cfg.auto} onChange={(v) => up({ auto: v })} />
        <Text style={{ color: t.muted, fontSize: 12.5, lineHeight: 18, marginTop: 2 }}>{tr('wp.autoD')}</Text>
      </View>

      {msg ? <Text style={{ color: msg.ok ? t.ok : t.danger, marginTop: 14, lineHeight: 20 }}>{msg.text}</Text> : null}
      <Pressable disabled={busy} onPress={(): void => { void apply(); }} accessibilityRole="button" style={[styles.cta, { backgroundColor: t.primary, opacity: busy ? 0.6 : 1 }]}>
        {busy ? <ActivityIndicator color={t.onPrimary} /> : <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 16 }}>{on ? tr('wp.update') : tr('wp.set')}</Text>}
      </Pressable>
      {on ? (
        <>
          <Pressable onPress={remove} accessibilityRole="button" style={{ alignItems: 'center', paddingVertical: 16 }}><Text style={{ color: t.danger, fontWeight: '600' }}>{tr('wp.remove')}</Text></Pressable>
          <Text style={{ color: t.muted, fontSize: 12.5, textAlign: 'center' }}>{tr('wp.removeD')}</Text>
        </>
      ) : null}
    </FullSheet>
  );
}

const styles = StyleSheet.create({
  previewBox: { alignSelf: 'center', borderWidth: 1, borderRadius: 24, padding: 10, marginTop: 16 },
  label: { fontSize: 12, fontWeight: '600', letterSpacing: 1, marginTop: 22, marginBottom: 10 },
  grid: { alignSelf: 'center', borderWidth: 1, borderRadius: 18, padding: 8, gap: 8 },
  gridRow: { flexDirection: 'row', gap: 8 },
  cell: { width: 56, height: 48, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  soft: { height: 48, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 10 },
  group: { borderWidth: 1, borderRadius: R.card, paddingHorizontal: 16, paddingVertical: 8 },
  toggle: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  cta: { height: 54, borderRadius: R.button, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
});
