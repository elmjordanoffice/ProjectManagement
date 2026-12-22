import { useId } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useGround } from './Ground';

/** The page's ground coming up from nothing over its first `over` points, so rows pass out of sight under what floats at the foot. */
export function Fade({ height, over }: { height: number; over: number }) {
  const ground = useGround();
  const id = useId();
  return (
    <View aria-hidden pointerEvents="none" style={{ height }}>
      <Svg width="100%" height={height}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset={0} stopColor={ground} stopOpacity={0} />
            <Stop offset={over / height} stopColor={ground} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height={height} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
