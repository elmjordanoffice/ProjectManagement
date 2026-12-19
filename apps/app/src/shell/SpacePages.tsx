import { useEffect, useId, useRef } from 'react';
import { ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { interpolate } from '@almodeer/i18n';
import { CHROME_MAX_FONT_SCALE, radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Badge, Description, PressLink, Text, domProps, isWeb, type PressRef } from '../ui';
import { useScrollFade } from '../ui/scrollFade';
import { useNavBadges, type NavBadge } from './badges';
import { currentness, SPACE_HOME } from './navOrder';
import { useCurrentPlace, useNav, type PageItem, type SpaceItem } from './nav';
import { NavMarkerFill, useNavMarker, type NavMarker } from './NavMarker';

/**
 * A sub-page's pill: a quiet text pill, or a neutral fill with a bold ink label where it is the current
 * page. The space beside it is already marked in orange, and the page's main action is orange, so the
 * row stays neutral and orange is never said three times at once.
 */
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
      ring="inner"
      style={({ hovered, pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[2],
        height,
        paddingHorizontal: t.touch ? space[4] : space[3],
        borderRadius: radius.pill,
        backgroundColor: current && !marker.carried ? t.c.fill : !current && (hovered || pressed) ? t.c.glassHover : 'transparent',
      })}
    >
      <Text
        variant="footnote"
        weight={current ? '600' : '500'}
        tone="primary"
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

function Row({ current, inset, style }: RowProps & { current: SpaceItem }) {
  const t = useTheme();
  const place = useCurrentPlace();
  const badges = useNavBadges();
  const marker = useNavMarker(place.section);
  // An edge where pills are hidden fades out, so a pill cut by the rail or the window reads as more to come, not as a broken label.
  const fade = useScrollFade({ horizontal: true, rtl: t.dir === 'rtl' });
  return (
    <View
      role="navigation"
      aria-label={interpolate(t.m.nav.pagesIn, { space: current.label(t.m) })}
      style={style}
    >
      {/* When the pills do not fit, the row scrolls sideways, and the ends that hide pills fade out. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} {...fade.props} style={fade.style}>
        {/* The inset is on the list itself, so the browser counts the end's inset in how far the row scrolls. */}
        <View
          role="list"
          style={{ flexDirection: 'row', alignItems: 'center', gap: space[1], paddingStart: inset.start, paddingEnd: inset.end }}
          onLayout={marker.onTrackLayout}
        >
          <NavMarkerFill marker={marker} radius={radius.pill} colour={t.c.fill} />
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
  // Shown on a sub-page, and on a page of the space with no row of its own (the rehearsal room), where no pill is current.
  const inside = place.section === null && place.pathname !== current?.href && place.pathname !== SPACE_HOME[current?.key ?? 'today'];
  if (!current || current.pages.length < 2 || !(current.pages.some((p) => p.key === place.section) || inside)) return null;
  // A new space starts its own row, so the marker never slides from a pill of the space before.
  return <Row key={current.key} current={current} {...props} />;
}
