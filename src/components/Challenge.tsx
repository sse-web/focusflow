import React, { useEffect, useState } from 'react';
import { Modal, Pressable, Text, TextInput, View } from 'react-native';
import { useTheme } from '../theme';

const rand = (n: number) => Math.floor(Math.random() * n);
const newCells = () => { const c = new Set<number>(); while (c.size < 4) c.add(rand(16)); return [...c]; };
const newSum = () => [12 + rand(78), 12 + rand(78)];

/** A memory grid or two sums to solve before a session can be left early. */
export default function Challenge({ onPass, onBack }: { onPass: () => void; onBack: () => void }) {
  const t = useTheme();
  const [memory] = useState(() => Math.random() < 0.5);
  const [cells, setCells] = useState(newCells);
  const [show, setShow] = useState(true);
  const [picked, setPicked] = useState<number[]>([]);
  const [sum, setSum] = useState(newSum);
  const [left, setLeft] = useState(2);
  const [answer, setAnswer] = useState('');
  const [wrong, setWrong] = useState(false);

  useEffect(() => {
    if (!memory) return;
    setShow(true);
    const id = setTimeout(() => setShow(false), 2000);
    return () => clearTimeout(id);
  }, [cells, memory]);

  const tap = (i: number) => {
    if (show || picked.includes(i)) return;
    if (!cells.includes(i)) { setWrong(true); setPicked([]); setCells(newCells()); return; }
    if (picked.length + 1 === cells.length) onPass(); else setPicked([...picked, i]);
  };
  const submit = () => {
    const ok = Number(answer) === sum[0] + sum[1];
    setAnswer(''); setWrong(!ok); setSum(newSum());
    if (ok) { if (left === 1) onPass(); else setLeft(left - 1); }
  };

  return (
    <Modal visible animationType="fade" onRequestClose={onBack}>
      <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 18 }}>
        <Text style={{ color: t.text, fontSize: 20, fontWeight: '800', textAlign: 'center' }}>
          {memory ? (show ? 'Remember these squares' : 'Tap the squares you saw') : left === 1 ? 'And one more' : 'Solve to leave early'}
        </Text>
        <Text style={{ color: t.muted, textAlign: 'center' }}>{wrong ? 'Not quite. Try this one.' : 'Leaving now earns 1 XP a minute instead of 2.'}</Text>
        {memory ? (
          <View style={{ width: 280, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {Array.from({ length: 16 }, (_, i) => (
              <Pressable key={i} onPress={() => tap(i)} accessibilityLabel={`Square ${i + 1}`}
                style={{ width: 64, height: 64, borderRadius: 8, borderWidth: 1, borderColor: t.border, backgroundColor: (show && cells.includes(i)) || picked.includes(i) ? t.primary : t.card }} />
            ))}
          </View>
        ) : (
          <>
            <Text style={{ color: t.text, fontSize: 36, fontWeight: '800' }}>{sum[0]} + {sum[1]} =</Text>
            <TextInput value={answer} onChangeText={setAnswer} keyboardType="number-pad" autoFocus onSubmitEditing={submit}
              style={{ color: t.text, borderColor: t.primary, borderWidth: 2, borderRadius: 12, width: 200, padding: 12, fontSize: 22, textAlign: 'center' }} />
            <Pressable onPress={submit} style={{ backgroundColor: t.primary, borderRadius: 24, paddingHorizontal: 32, paddingVertical: 12 }}>
              <Text style={{ color: t.onPrimary, fontWeight: '700' }}>Submit</Text>
            </Pressable>
          </>
        )}
        <Pressable onPress={onBack} hitSlop={12}><Text style={{ color: t.primary, fontWeight: '700', padding: 10 }}>Keep focusing</Text></Pressable>
      </View>
    </Modal>
  );
}
