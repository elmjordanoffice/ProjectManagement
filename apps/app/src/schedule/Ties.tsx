import { memo } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { ganttTie, type GanttLink } from '@almodeer/charts';
import { useLook } from '../kit/look';
import { TIES } from './carry';
import { mark } from './mark';

/** A link of what hangs on the bar in the hand, while it is moved. */
export interface Tie {
  id: string;
  /** The task it comes down on, whose bar it goes along with, and by which of its ends. */
  to: string;
  end: 'from' | 'to';
  step: number;
  type: GanttLink;
  at: ReturnType<typeof ganttTie>;
}

/** Each in a layer of its own, which goes with its bar (`hand.ts`). */
export const Ties = memo(function Ties({ of }: { of: readonly Tie[] }) {
  const { c, rtl } = useLook();
  return (
    <View {...mark({ ties: '' })} style={{ position: 'absolute', top: 0, start: 0, opacity: TIES.strength }}>
      {of.map(({ id, to, end, step, at: { x, y, width, height, d } }) => (
        <View key={id} {...mark({ tie: id, to, end, step: String(step), lies: `${x} ${x + width}` })} style={{ position: 'absolute', top: y, start: x, width, height, transform: rtl ? [{ scaleX: -1 }] : undefined }}>
          <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
            <Path d={d} fill="none" stroke={c.planned} strokeWidth={1.5} strokeLinecap="round" />
          </Svg>
        </View>
      ))}
    </View>
  );
});
