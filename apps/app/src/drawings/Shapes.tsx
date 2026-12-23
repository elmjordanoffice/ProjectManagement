import type { Shape } from '@almodeer/charts';
import { Path } from 'react-native-svg';
import { useGround } from '../kit/Ground';
import { useLook } from '../kit/look';

/** Draws what a layout worked out, in the reader's colours. It goes inside an `Svg`, or a layer of a `Drawing`. */
export function Shapes({ of }: { of: readonly Shape[] }) {
  const { c } = useLook();
  const ground = useGround();
  return of.map(({ d, fill, line, width, dash, round, opacity }, i) => (
    <Path
      key={i}
      d={d}
      fill={fill ? (fill === 'ground' ? ground : c[fill]) : 'none'}
      stroke={line ? c[line] : undefined}
      strokeWidth={line ? width : undefined}
      strokeDasharray={dash}
      strokeLinecap={round ? 'round' : 'butt'}
      strokeLinejoin="round"
      opacity={opacity}
    />
  ));
}
