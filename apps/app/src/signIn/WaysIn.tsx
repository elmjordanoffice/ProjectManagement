import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { interpolate, signInWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { edge } from '../kit/edge';
import { useLook } from '../kit/look';
import { Act, Acts } from '../kit/parts/Buttons';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';
import type { ServerConfig } from '../lib/auth';
import { lastWayIn, type WayIn } from '../lib/wayIn';
import { Spinner } from '../ui/Spinner';
import { Icon } from '../ui/Icon';
import { KeyIcon } from '../ui/icons';

/** Google's and Microsoft's own marks, unchanged and in their own colours, as their rules ask. */
const MARKS: Record<Exclude<WayIn, 'oidc'>, { box: string; paths: readonly (readonly [fill: string, d: string])[] }> = {
  google: {
    box: '0 0 48 48',
    paths: [
      ['#EA4335', 'M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z'],
      ['#4285F4', 'M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z'],
      ['#FBBC05', 'M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z'],
      ['#34A853', 'M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z'],
    ],
  },
  microsoft: {
    box: '0 0 21 21',
    paths: [
      ['#F25022', 'M1 1h9v9H1z'],
      ['#7FBA00', 'M11 1h9v9h-9z'],
      ['#00A4EF', 'M1 11h9v9H1z'],
      ['#FFB900', 'M11 11h9v9h-9z'],
    ],
  },
};

const WAYS: readonly WayIn[] = ['google', 'microsoft', 'oidc'];

/**
 * The ways in this copy has, so that none leads nowhere. They weigh the same, so none is orange, and the one used last on this
 * device comes first. `again`: whoever was here a moment ago signs in again, so that one stands alone until the others are asked for.
 */
export function WaysIn({ has, going, again, onChoose }: { has: ServerConfig['providers']; going: string | null; again: boolean; onChoose: (way: WayIn) => void }) {
  const { locale } = useLook();
  const [all, setAll] = useState(false);
  const last = lastWayIn();
  const ways = WAYS.filter((way) => has[way]).sort((a, b) => Number(b === last) - Number(a === last));
  const alone = again && !all && ways.length > 1 && ways[0] === last;
  return (
    <View style={{ gap: 12 }}>
      {(alone ? ways.slice(0, 1) : ways).map((way) => (
        <Way key={way} way={way} name={has.oidc} last={way === last && !alone} going={going === way} onPress={() => (going ? undefined : onChoose(way))} />
      ))}
      {alone ? (
        <Acts>
          <Act onPress={() => setAll(true)}>{signInWords(locale).otherWays}</Act>
        </Acts>
      ) : null}
    </View>
  );
}

function Way({ way, name, last, going, onPress }: { way: WayIn; /** What a service of their own is called. */ name: string | null; last: boolean; going: boolean; onPress: () => void }) {
  const { c, layout, locale, scale } = useLook();
  const w = signInWords(locale);
  const mark = way === 'oidc' ? null : MARKS[way];
  const across = 20 * Math.min(scale, 1.6);
  return (
    <Target
      to={{ onPress }}
      gives={!going}
      aria-busy={going || undefined}
      style={({ hovered }) => [
        { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52, paddingVertical: 10, paddingHorizontal: 20, borderRadius: scale > 1.3 ? corners.sheet : corners.full },
        edge(hovered ? c.ink : c.control),
      ]}
    >
      {mark ? (
        <Svg aria-hidden width={across} height={across} viewBox={mark.box}>
          {mark.paths.map(([fill, d]) => (
            <Path key={d} fill={fill} d={d} />
          ))}
        </Svg>
      ) : (
        <Icon icon={KeyIcon} size={across} color={c.ink} />
      )}
      <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 }}>
        <Words weight="600" tight style={{ flexShrink: 1 }}>
          {interpolate(w[way], { provider: name ?? '' })}
        </Words>
        {going ? (
          <Spinner color={c.ink} label={null} />
        ) : last ? (
          <Words as="small" weight="500" tone="mute">
            {w.last[layout === 'phone' ? 'phone' : 'other']}
          </Words>
        ) : null}
      </View>
    </Target>
  );
}
