import { cubicBezier } from 'react-native-reanimated';
import { movement } from '@almodeer/tokens';
import { useLook } from '../look';

const curve = cubicBezier(...movement.curve);
const fade = { from: { opacity: 0 }, to: { opacity: 1 } };

/** How something comes in: by its own movement, or by a short fade where less motion is asked for. */
export function useComing(from: object, duration: number = movement.standard) {
  const { still } = useLook();
  return still
    ? { animationName: fade, animationDuration: movement.reducedFade }
    : { animationName: { from }, animationDuration: duration, animationTimingFunction: curve };
}
