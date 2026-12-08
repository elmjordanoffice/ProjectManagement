import { useEffect, useId, useRef, useState } from 'react';
import { ScrollView, View, type NativeScrollEvent, type StyleProp, type ViewStyle } from 'react-native';
import { interpolate } from '@almodeer/i18n';
import { CHROME_MAX_FONT_SCALE, radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Badge, Description, PressLink, Text, domProps, isWeb, web, type PressRef } from '../ui';
import { useNavBadges, type NavBadge } from './badges';
import { currentness } from './navOrder';
import { useCurrentPlace, useNav, type PageItem, type SpaceItem } from './nav';
import { NavMarkerFill, useNavMarker, type NavMarker } from './NavMarker';

/** A sub-page's pill: a quiet text pill, or orange with an ink label where it is the current page. */
function PagePill({ page, marker, badge }: { page: PageItem; marker: NavMarker; badge?: NavBadge }) {
  const t = useTheme();
  const place = useCurrentPlace();
  const ref = useRef<PressRef>(null);
  const describedBy = useId();
  const current = place.section === page.key;
  const height = t.touch ? 44 : 32;
  useEffect(() => {
    // When the row is wider than the screen, the current pill is brought towards the middle of the row, with its neighbours beside it.
    if (current && isWeb) (ref.current as unknown as HTMLElement | null)?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  }, [current]);
  return (
    <PressLink
      ref={ref}
      href={page.href}
      aria-current={currentness(place.pathname, page.href, current)}
      {...domProps({ 'aria-describedby': badge ? describedBy : undefined })}
      // A blue ring inside the orange pill would be hard to see, so the current pill's ring sits outside it.
      ring={current ? 'outer' : 'inner'}
      style={({ hovered, pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[2],
        height,
        paddingHorizontal: t.touch ? space[4] : space[3],
        borderRadius: radius.pill,
        backgroundColor: current && !marker.carried ? t.c.accent : !current && (hovered || pressed) ? t.c.glassHover : 'transparent',
      })}
    >
      <Text
        variant="footnote"
        weight={current ? '600' : '500'}
        tone={current ? 'onAccent' : 'primary'}
        numberOfLines={1}
        maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
      >
        {page.label(t.m)}
      </Text>
      {badge ? (
        <View aria-hidden>
          <Badge count={badge.count} strong={badge.strong} />
        </View>
      ) : null}
      {badge ? <Description id={describedBy}>{badge.label}</Description> : null}
    </PressLink>
  );
}

interface RowProps {
  inset: { start: number; end: number };
  style?: StyleProp<ViewStyle>;
}

/** How far the row fades out at an edge it can still scroll towards. */
const FADE = 32;

/**
 * Which ends of a sideways row still hide pills. A row laid out right to left scrolls from its
 * right-hand start, and the browser counts that offset below zero, so the distance from the start is
 * the offset's size in either direction.
 */
function useScrollEnds() {
  const [ends, setEnds] = useState({ start: false, end: false });
  const size = useRef({ view: 0, content: 0, offset: 0 });
  const update = () => {
    const { view, content, offset } = size.current;
    const fromStart = Math.abs(offset);
    const next = { start: fromStart > 1, end: content - view - fromStart > 1 };
    setEnds((was) => (was.start === next.start && was.end === next.end ? was : next));
  };
  return {
    ends,
    onLayout: (width: number) => ((size.current.view = width), update()),
    onContentSizeChange: (width: number) => ((size.current.content = width), update()),
    onScroll: (e: { nativeEvent: NativeScrollEvent }) => ((size.current.offset = e.nativeEvent.contentOffset.x), update()),
  };
}

function Row({ current, inset, style }: RowProps & { current: SpaceItem }) {
  const t = useTheme();
  const place = useCurrentPlace();
  const badges = useNavBadges();
  const marker = useNavMarker(place.section);
  const scroll = useScrollEnds();
  // An edge where pills are hidden fades out, so a pill cut by the rail or the window reads as more to come, not as a broken label.
  const towards = t.dir === 'rtl' ? 'left' : 'right';
  const mask = `linear-gradient(to ${towards}, transparent 0, #000 ${scroll.ends.start ? FADE : 0}px, #000 calc(100% - ${scroll.ends.end ? FADE : 0}px), transparent 100%)`;
  const faded = scroll.ends.start || scroll.ends.end ? web({ maskImage: mask, WebkitMaskImage: mask }) : null;
  return (
    <View
      role="navigation"
      aria-label={interpolate(t.m.nav.pagesIn, { space: current.label(t.m) })}
      style={style}
    >
      {/* When the pills do not fit, the row scrolls sideways, and the ends that hide pills fade out. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={scroll.onScroll}
        onLayout={(e) => scroll.onLayout(e.nativeEvent.layout.width)}
        onContentSizeChange={(w) => scroll.onContentSizeChange(w)}
        style={faded}
      >
        {/* The inset is on the list itself, so the browser counts the end's inset in how far the row scrolls. */}
        <View
          role="list"
          style={{ flexDirection: 'row', alignItems: 'center', gap: space[1], paddingStart: inset.start, paddingEnd: inset.end }}
          onLayout={marker.onTrackLayout}
        >
          <NavMarkerFill marker={marker} radius={radius.pill} />
          {current.pages.map((page) => (
            <View key={page.key} role="listitem" onLayout={(e) => marker.report(page.key, e.nativeEvent.layout)}>
              <PagePill page={page} marker={marker} badge={badges[page.key]} />
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

/**
 * The sub-page row (docs/design-system.md section 8.1): the current space's sub-pages as a row of
 * pills under the toolbar on a tablet, and on a desktop while the sidebar is folded to the rail. (A
 * phone lists a space's pages on the space's home instead.) It is a list of links, not a segmented
 * control, so it never looks like a page's views. A space with a single page has no row, since there
 * is nothing to choose. `inset` is where the pills start and end.
 */
export function SpacePages(props: RowProps) {
  const place = useCurrentPlace();
  const { spaces } = useNav();
  const current = spaces.find((s) => s.key === place.space);
  if (!current || current.pages.length < 2 || !current.pages.some((p) => p.key === place.section)) return null;
  // A new space starts its own row, so the marker never slides from a pill of the space before.
  return <Row key={current.key} current={current} {...props} />;
}
