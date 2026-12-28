import React from 'react';
import { StyleSheet, View } from 'react-native';
import { isFull } from '../edition';
import { useEnabled } from '../plugins/enabled';
import { resolveSlot, type PluginExtension, type SlotMode, type SlotName } from '../plugins/engine';
import { EXTENSIONS } from '../plugins/extensions';

/** A plugin that fails to draw disappears; the screen around it carries on. */
class Boundary extends React.Component<{ id: string; fallback?: React.ReactNode; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.warn(`Plugin ${this.props.id} failed`, e); }
  render() { return <>{this.state.failed ? this.props.fallback ?? null : this.props.children}</>; }
}

/** The first plugin that says it takes over replaces the screen's own content. */
function Replace({ list, slot, ctx, fallback }: { list: PluginExtension[]; slot: SlotName; ctx?: object; fallback: React.ReactNode }) {
  const [first, ...rest] = list;
  const takes = first.replaces?.[slot]?.() ?? true;
  const Part = first.slots![slot]!;
  if (takes) return <Boundary id={first.id} fallback={fallback}><Part {...ctx} /></Boundary>;
  return rest.length ? <Replace key={rest[0].id} list={rest} slot={slot} ctx={ctx} fallback={fallback} /> : <>{fallback}</>;
}

/** Draws what the enabled plugins put in this place, with optional Bento layout mode (stack | row | grid | replace). */
export default function PluginSlot({ name, ctx, fallback, mode }: { name: SlotName; ctx?: object; fallback?: React.ReactNode; mode?: SlotMode }) {
  const enabled = useEnabled();
  const list = resolveSlot(EXTENSIONS, name, isFull, enabled);
  if (fallback !== undefined || mode === 'replace') {
    return list.length ? <Replace key={list[0].id} list={list} slot={name} ctx={ctx} fallback={fallback ?? null} /> : <>{fallback ?? null}</>;
  }
  if (!list.length) return null;

  const items = list.map((e) => {
    const Part = e.slots![name]!;
    return (
      <Boundary key={e.id} id={e.id}>
        <Part {...ctx} />
      </Boundary>
    );
  });

  if (mode === 'grid') return <View style={styles.grid}>{items}</View>;
  if (mode === 'row') return <View style={styles.row}>{items}</View>;
  if (mode === 'stack') return <View style={styles.stack}>{items}</View>;
  return <>{items}</>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, marginVertical: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  stack: { gap: 10 },
});
