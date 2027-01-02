import type { ReactNode } from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { BAR_GROWS, placeColours, placeEdge } from '@almodeer/tokens';
import { spokenCount } from '@almodeer/i18n';
import { Icon, type IconComponent } from '../../ui/Icon';
import { isWeb } from '../../ui/web';
import { edge, lined } from '../edge';
import type { Press } from '../hand';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import { heardAs } from '../Heard';

/** A space on the rail or in a phone's tab bar: its icon over its name, which stops growing before the bar would. */
export function Tab({ to, words, icon, on, current, count = 0, line, close, grows = BAR_GROWS, countTop, ring, bar, onWide, style }: {
  to: Press;
  words: string;
  icon: IconComponent;
  on: boolean;
  /** `page` on its own page, `true` on one inside it. */
  current: 'page' | 'true' | undefined;
  count?: number;
  /** The height of the name's line, before it grows. */
  line: number;
  /** Its letters stand a little closer, where a long name has little room. Arabic letters join, and keep their places. */
  close?: boolean;
  /** The most the name grows by. */
  grows?: number;
  countTop: number;
  ring: 'inside' | 'around';
  /** The place you are in is a dark pill on either; in dark its grey depends on the bar's own. */
  bar: 'side' | 'tabs';
  /** Told how wide its name is. */
  onWide?: (width: number) => void;
  style: (hovered: boolean) => StyleProp<ViewStyle>;
}) {
  const { appearance, c, firm, locale, scale } = useLook();
  const here = placeColours(appearance, bar, firm);
  // A browser evens out what passes beneath the bar, so the pill stands off it by itself there.
  const round = isWeb || firm || bar === 'side' ? undefined : placeEdge[appearance];
  const heard = heardAs(count ? spokenCount(locale, 'today', count) : null);
  return (
    <Target to={to} ring={ring} aria-current={current} aria-label={heard.label} style={({ hovered }) => [{ alignItems: 'center', justifyContent: 'center', }, style(hovered && !on), on ? { backgroundColor: here.ground, ...(round ? edge(round, 1) : lined(3)) } : null]}>
      <Icon icon={icon} size={24} weight={on ? 'fill' : 'regular'} color={on ? here.words : c.mute} />
      {heard.words}
      <View aria-hidden={heard.hidden} onLayout={onWide ? (e) => onWide(e.nativeEvent.layout.width) : undefined}>
        <Words as="small" align="center" weight={on ? '600' : '500'} tone="mute" grows={grows} style={{ lineHeight: line * (isWeb ? Math.min(scale, grows) : 1), ...(close && locale === 'en' ? { letterSpacing: -0.26 * Math.min(scale, grows) } : null), ...(on ? { color: here.words } : null) }}>
          {words}
        </Words>
      </View>
      {count ? <Count top={countTop}>{count}</Count> : null}
    </Target>
  );
}

/** Today's number on its icon. The link's own words say what it counts. */
function Count({ top, children }: { top: number; children: ReactNode }) {
  return (
    <View {...(isWeb ? { dataSet: { count: '' } } : null)} style={{ position: 'absolute', top, start: '50%', marginStart: 7 }}>
      <CountBadge>{children}</CountBadge>
    </View>
  );
}

/** How many things need the person: a small round in the brand's orange, the one there is in the bars. */
export function CountBadge({ children }: { children: ReactNode }) {
  const { c, letters } = useLook();
  return (
    <View aria-hidden pointerEvents="none" style={{ minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: c.accent, alignItems: 'center' }}>
      <Text allowFontScaling={false} style={{ fontFamily: letters('small', { weight: '600', script: 'en' }).fontFamily, fontSize: 13, lineHeight: 20, color: c.onAccent }}>
        {children}
      </Text>
    </View>
  );
}
