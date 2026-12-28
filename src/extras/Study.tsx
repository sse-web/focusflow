import { useOption } from '../plugins/optionsStore';
import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Chip from '../components/Chip';
import FullSheet from '../components/FullSheet';
import Segmented from '../components/Segmented';
import { fetchPacks, installPack, removePack, usePacks, type Pack } from '../plugins/packs';
import { useTheme } from '../theme';
import { toDateStr } from '../util/date';
import { habitStreak, isWeak, progress, review, STARTER, type Chapter } from './logic';
import { uid, useExtras, type Note } from './store';
import { AddRow, Button, Card, Input } from './ui';

const set = useExtras.setState;
const wrap = { flexDirection: 'row', flexWrap: 'wrap' } as const;

export function SyllabusSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const all = useExtras((s) => s.chapters);
  const first = useOption('syllabus', 'targetExam', 'JEE');
  const [picked, setExam] = useState('');
  const exam = picked || first;
  const [subject, setSubject] = useState('Physics');
  const exams = [...new Set([...Object.keys(STARTER), ...all.map((c) => c.exam), 'NDA', 'CAT', 'Boards'])];
  const subjects = [...new Set([...Object.keys(STARTER[exam] ?? {}), ...all.filter((c) => c.exam === exam).map((c) => c.subject)])];
  const sub = subjects.includes(subject) ? subject : subjects[0] ?? 'General';
  const mine = all.filter((c) => c.exam === exam && c.subject === sub);
  const chapter = (name: string): Chapter => ({ id: uid(), exam, subject: sub, name, done: false, revisions: 0, confidence: 0 });
  const change = (id: string, p: Partial<Chapter>) => set((s) => ({ chapters: s.chapters.map((c) => (c.id === id ? { ...c, ...p } : c)) }));
  return (
    <FullSheet title="Syllabus" onClose={onClose}>
      <View style={wrap}>{exams.map((e) => <Chip key={e} label={e} selected={e === exam} onPress={() => setExam(e)} />)}</View>
      <View style={wrap}>{subjects.map((x) => <Chip key={x} label={x} selected={x === sub} onPress={() => setSubject(x)} />)}</View>
      <Text style={{ color: t.primary, fontSize: 26, fontWeight: '800', marginTop: 8 }}>{Math.round(progress(mine) * 100)}%</Text>
      <Text style={{ color: t.muted }}>{mine.filter((c) => c.done).length} of {mine.length} done · {mine.filter(isWeak).length} weak</Text>
      {!mine.length && STARTER[exam]?.[sub] ? <View style={{ marginTop: 12 }}><Button label="Add a starter chapter list" onPress={() => set((s) => ({ chapters: [...s.chapters, ...STARTER[exam][sub].map(chapter)] }))} /></View> : null}
      {mine.map((c) => (
        <Card key={c.id}>
          <Pressable onPress={() => change(c.id, { done: !c.done })} onLongPress={() => set((s) => ({ chapters: s.chapters.filter((x) => x.id !== c.id) }))}>
            <Text style={{ color: t.text, fontWeight: '700' }}>{c.done ? '✓ ' : '○ '}{c.name}</Text>
          </Pressable>
          <View style={[wrap, { marginTop: 6 }]}>
            <Chip label={`Revised ${c.revisions}×`} selected={c.revisions > 0} onPress={() => change(c.id, { revisions: (c.revisions + 1) % 4 })} />
            <Chip label={['Confidence?', 'Weak', 'Okay', 'Strong'][c.confidence]} selected={c.confidence > 0} onPress={() => change(c.id, { confidence: ((c.confidence + 1) % 4) as Chapter['confidence'] })} />
          </View>
        </Card>
      ))}
      <AddRow placeholder="Add a chapter" onAdd={(name) => set((s) => ({ chapters: [...s.chapters, chapter(name)] }))} />
      <Text style={{ color: t.muted, fontSize: 12, marginTop: 10 }}>Tap to mark done. Hold a chapter to delete it.</Text>
    </FullSheet>
  );
}

export function HabitsSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const habits = useExtras((s) => s.habits);
  const today = toDateStr(new Date());
  const toggle = (id: string) => set((s) => ({ habits: s.habits.map((h) => (h.id !== id ? h : { ...h, done: h.done.includes(today) ? h.done.filter((d) => d !== today) : [...h.done, today].slice(-400) })) }));
  return (
    <FullSheet title="Daily routine" onClose={onClose}>
      {habits.map((h) => (
        <Card key={h.id}>
          <Pressable onPress={() => toggle(h.id)} onLongPress={() => set((s) => ({ habits: s.habits.filter((x) => x.id !== h.id) }))}>
            <Text style={{ color: t.text, fontWeight: '700', fontSize: 16 }}>{h.done.includes(today) ? '✓ ' : '○ '}{h.name}</Text>
            <Text style={{ color: t.muted, fontSize: 12.5 }}>{habitStreak(h.done, today)}-day streak</Text>
          </Pressable>
        </Card>
      ))}
      <AddRow placeholder="For example: formula revision" onAdd={(name) => set((s) => ({ habits: [...s.habits, { id: uid(), name, done: [] }] }))} />
      <Text style={{ color: t.muted, fontSize: 12, marginTop: 10 }}>Tap to tick today. Hold to delete.</Text>
    </FullSheet>
  );
}

export function RevisionSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const notes = useExtras((s) => s.notes);
  const installed = usePacks((s) => s.installed);
  const [kind, setKind] = useState<Note['kind']>('mistake');
  const [q, setQ] = useState('');
  const [a, setA] = useState('');
  const [shown, setShown] = useState('');
  const [packs, setPacks] = useState<Pack[]>([]);
  const today = toDateStr(new Date());
  const due = notes.filter((n) => n.due <= today);
  useEffect(() => { fetchPacks().then((p) => setPacks(p.filter((x) => x.type === 'cards'))).catch(() => {}); }, []);
  const answer = (n: Note, ok: boolean) => { set((s) => ({ notes: s.notes.map((x) => (x.id === n.id ? { ...x, ...review(x.box, ok, today) } : x)) })); setShown(''); };
  const item = (n: Note, reviewing: boolean) => (
    <Card key={n.id}>
      <Pressable onPress={() => setShown(shown === n.id ? '' : n.id)} onLongPress={() => set((s) => ({ notes: s.notes.filter((x) => x.id !== n.id) }))}>
        <Text style={{ color: t.muted, fontSize: 11.5 }}>{n.kind.toUpperCase()}{n.subject ? ` · ${n.subject}` : ''}</Text>
        <Text style={{ color: t.text, fontWeight: '700', marginTop: 2 }}>{n.q}</Text>
        {shown === n.id ? <Text style={{ color: t.text, marginTop: 8 }}>{n.a || 'No answer written.'}</Text> : null}
      </Pressable>
      {reviewing && shown === n.id ? <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}><Button soft label="Forgot" onPress={() => answer(n, false)} /><Button label="Remembered" onPress={() => answer(n, true)} /></View> : null}
    </Card>
  );
  return (
    <FullSheet title="Revision" onClose={onClose}>
      <Text style={{ color: t.text, fontSize: 18, fontWeight: '700' }}>Due today: {due.length}</Text>
      {due.slice(0, 20).map((n) => item(n, true))}
      <Text style={{ color: t.muted, marginTop: 18, marginBottom: 8, fontWeight: '700' }}>ADD</Text>
      <Segmented items={[{ key: 'mistake', label: 'Mistake' }, { key: 'formula', label: 'Formula' }, { key: 'card', label: 'Card' }]} value={kind} onChange={setKind} />
      <Input value={q} onChangeText={setQ} placeholder={kind === 'mistake' ? 'The question you got wrong' : 'Front'} style={{ marginTop: 8 }} multiline />
      <Input value={a} onChangeText={setA} placeholder={kind === 'mistake' ? 'Why, and the right method' : 'Back'} style={{ marginVertical: 8 }} multiline />
      <Button label="Save" disabled={!q.trim()} onPress={() => { set((s) => ({ notes: [{ id: uid(), kind, subject: '', q: q.trim(), a: a.trim(), box: 0, due: today }, ...s.notes] })); setQ(''); setA(''); }} />
      <Text style={{ color: t.muted, marginTop: 18, fontWeight: '700' }}>FORMULA AND CARD PACKS</Text>
      <View style={[wrap, { marginTop: 8 }]}>{packs.map((p) => <Chip key={p.id} label={p.name} selected={!!installed[p.id]} onPress={() => { if (installed[p.id]) removePack(p.id); else void installPack(p).catch(() => {}); }} />)}</View>
      <Text style={{ color: t.muted, marginTop: 18, fontWeight: '700' }}>ALL ({notes.length})</Text>
      {notes.slice(0, 50).map((n) => item(n, false))}
    </FullSheet>
  );
}

export function ParkingSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const parked = useExtras((s) => s.parked);
  return (
    <FullSheet title="Parking lot" onClose={onClose}>
      <Text style={{ color: t.muted }}>Park the thought and get back to work. Deal with it later.</Text>
      <AddRow placeholder="Something to look up later" onAdd={(text) => set((s) => ({ parked: [{ id: uid(), text, at: Date.now() }, ...s.parked].slice(0, 200) }))} />
      {parked.map((p) => (
        <Card key={p.id}>
          <Pressable onPress={() => set((s) => ({ parked: s.parked.filter((x) => x.id !== p.id) }))}><Text style={{ color: t.text }}>{p.text}</Text></Pressable>
        </Card>
      ))}
      {parked.length ? <Text style={{ color: t.muted, fontSize: 12, marginTop: 10 }}>Tap a note to clear it.</Text> : null}
    </FullSheet>
  );
}
