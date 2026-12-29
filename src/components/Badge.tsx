import React from 'react';
import { SvgXml } from 'react-native-svg';

export default function Badge({ svg, size, dim }: { svg: string; size: number; dim?: boolean }) {
  return <SvgXml xml={svg} width={size} height={size * 1.18} opacity={dim ? 0.25 : 1} />;
}
