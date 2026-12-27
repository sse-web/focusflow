import React from 'react';
import { isFull } from '../edition';
import { useEnabled } from '../plugins/enabled';
import { resolveSlot, type PluginExtension, type SlotName } from '../plugins/engine';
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

/** Draws what the enabled plugins put in this place. Nothing at all when none do. */
export default function PluginSlot({ name, ctx, fallback }: { name: SlotName; ctx?: object; fallback?: React.ReactNode }) {
  const enabled = useEnabled();
  const list = resolveSlot(EXTENSIONS, name, isFull, enabled);
  if (fallback !== undefined) return list.length ? <Replace key={list[0].id} list={list} slot={name} ctx={ctx} fallback={fallback} /> : <>{fallback}</>;
  return (
    <>
      {list.map((e) => {
        const Part = e.slots![name]!;
        return <Boundary key={e.id} id={e.id}><Part {...ctx} /></Boundary>;
      })}
    </>
  );
}
