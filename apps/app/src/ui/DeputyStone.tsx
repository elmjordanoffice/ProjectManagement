import Svg, { Path } from 'react-native-svg';
import { brand } from '@almodeer/tokens';
import { isWeb } from './web';

/** Its name always stands beside it, so a screen reader passes over it: a browser and the apps each have their own word for that. */
const HIDDEN: object = isWeb ? { 'aria-hidden': true } : { accessibilityElementsHidden: true, importantForAccessibility: 'no' };

/** The orange top stone of the Almodeer mark, unchanged from the brand file. It marks everything Deputy says. */
export function DeputyStone({ size = 16, color = brand.orange }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size * 0.62} viewBox="36.5 11.3 35 21.3" {...HIDDEN}>
      <Path
        d="M70.94 20.52C70.39 14.34 64.98 11 54.82 11.89C44.66 12.78 36.52 17.31 37.06 23.48C37.67 30.46 42.34 33.06 54.87 31.96C67.4 30.87 71.55 27.49 70.94 20.52Z"
        fill={color}
      />
    </Svg>
  );
}
