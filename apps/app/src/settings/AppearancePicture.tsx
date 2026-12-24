import { View } from 'react-native';
import Svg, { ClipPath, Defs, G, Rect } from 'react-native-svg';
import { rolesFor } from '@almodeer/tokens';
import { useLook } from '../kit';

const SIZE = { width: 200, height: 110 };

/** The app in one appearance, small: the sidebar with its lines, a page's large words, its drawing, and its one action. */
function Scene({ of }: { of: 'light' | 'dark' }) {
  const { firm } = useLook();
  const c = rolesFor(of, firm);
  const line = (x: number, y: number, width: number, height: number, fill: string) => <Rect x={x} y={y} width={width} height={height} rx={height / 2} fill={fill} />;
  return (
    <G>
      <Rect width={SIZE.width} height={SIZE.height} fill={c.paper} />
      <Rect x={10} y={10} width={44} height={90} rx={9} fill={c.quiet} />
      {line(18, 20, 26, 5, c.ink)}
      {line(18, 34, 20, 4, c.planned)}
      {line(18, 45, 24, 4, c.planned)}
      {line(68, 18, 92, 11, c.ink)}
      {line(68, 34, 62, 11, c.ink)}
      {line(68, 66, 112, 2, c.planned)}
      {line(68, 64, 54, 6, c.ink)}
      {line(68, 84, 40, 13, c.accent)}
    </G>
  );
}

/** Half and half where the device decides. */
export function AppearancePicture({ of }: { of: 'system' | 'light' | 'dark' }) {
  const { rtl } = useLook();
  const half = SIZE.width / 2;
  return (
    <View style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, transform: rtl ? [{ scaleX: -1 }] : undefined }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${SIZE.width} ${SIZE.height}`} preserveAspectRatio="xMidYMid slice">
        <Scene of={of === 'dark' ? 'dark' : 'light'} />
        {of === 'system' ? (
          <>
            <Defs>
              <ClipPath id="by-night">
                <Rect x={half} width={half} height={SIZE.height} />
              </ClipPath>
            </Defs>
            <G clipPath="url(#by-night)">
              <Scene of="dark" />
            </G>
          </>
        ) : null}
      </Svg>
    </View>
  );
}
