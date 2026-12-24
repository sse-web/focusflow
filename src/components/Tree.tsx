import React from 'react';
import Svg, { Circle, Ellipse, Rect } from 'react-native-svg';
import type { TreeKind } from '../progress';

const TRUNK = '#8B5E3C';

/** A small drawn tree. The canopy takes the subject's colour. */
export default function Tree({ kind, color, size = 40 }: { kind: TreeKind; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" accessibilityLabel={`${kind} tree`}>
      {kind === 'sprout' ? (
        <>
          <Rect x={19} y={22} width={2} height={12} rx={1} fill={TRUNK} />
          <Ellipse cx={14} cy={22} rx={6} ry={3.5} fill={color} rotation={-25} origin="14, 22" />
          <Ellipse cx={26} cy={19} rx={6} ry={3.5} fill={color} rotation={25} origin="26, 19" />
        </>
      ) : kind === 'sapling' ? (
        <>
          <Rect x={18.5} y={20} width={3} height={15} rx={1.5} fill={TRUNK} />
          <Circle cx={20} cy={15} r={9} fill={color} />
        </>
      ) : kind === 'tree' ? (
        <>
          <Rect x={18} y={21} width={4} height={15} rx={2} fill={TRUNK} />
          <Circle cx={20} cy={14} r={10} fill={color} />
          <Circle cx={12} cy={21} r={7} fill={color} />
          <Circle cx={28} cy={21} r={7} fill={color} />
        </>
      ) : (
        <>
          <Rect x={17} y={20} width={6} height={17} rx={2} fill={TRUNK} />
          <Circle cx={20} cy={11} r={9} fill={color} />
          <Circle cx={11} cy={19} r={8} fill={color} />
          <Circle cx={29} cy={19} r={8} fill={color} />
          <Circle cx={20} cy={22} r={9} fill={color} />
        </>
      )}
    </Svg>
  );
}
