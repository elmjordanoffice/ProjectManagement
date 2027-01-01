import { useMemo, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { estimateTextWidth } from '@almodeer/charts/geometry';
import { corner, FIGURE_GROWS, growthOf, styleOf, tilePlace, tilesFrom, tilesMost, WIDE } from '@almodeer/tokens';
import { formatDate, formatNumber, tileWords } from '@almodeer/i18n';
import { DeputyStone } from '../../ui/DeputyStone';
import { domProps } from '../../ui/web';
import { PageArea, usePage, type Page } from '../Page';
import { PageGround } from '../PageGround';
import { edge } from '../edge';
import { DEPUTY_KEYS } from '../frame/DeputyButton';
import { slides } from '../frame/useAside';
import { FrameTop, useScroller } from '../frame/FrameTop';
import { Keys } from '../frame/Keys';
import { useKeptClear } from '../frame/room';
import { stoneMark } from '../frame/stoneMark';
import { useLook } from '../look';
import { usePlace } from '../parts/landing';
import { Target } from '../Target';
import { Words, type TextNode } from '../Words';
import type { PageHeadProps, TilePageProps } from './contract';
import { Digits } from './Figure';
import { useTiled } from './look';
import { TileGrid } from './Tile';
import { useRealWidth } from './useRealWidth';

/** A page of tiles. It fills the window under the bars, holds its light in the corners while it scrolls, and is never wider than its tiles can be read across. */
export function TilePage(props: TilePageProps) {
  return (
    <PageGround>
      <Whole {...props} />
    </PageGround>
  );
}

function Whole({ head, children, scrollRef }: TilePageProps) {
  const phone = useLook().layout === 'phone';
  const scroller = useScroller(scrollRef);
  const kept = useKeptClear();
  return (
    <ScrollView ref={scroller} style={[{ flex: 1 }, kept]} contentContainerStyle={{ flexGrow: 1, paddingBottom: phone ? 128 : 48 }}>
      <AsTiles above={phone ? <FrameTop inset={6} /> : null}>
        {head}
        <TileGrid>{children}</TileGrid>
      </AsTiles>
    </ScrollView>
  );
}

/** From where a page of tiles starts, and as wide as its tiles are read across. `above`: what stands over it, from edge to edge. */
export function AsTiles({ above, children }: { above?: ReactNode; children: ReactNode }) {
  const { frame, scale, window } = useLook();
  const { start, end } = tilePlace[frame];
  const most = tilesMost(window.width);
  const room = window.width - start - end;
  const from = tilesFrom(window.width, room);
  const { width, ...measured } = useRealWidth(Math.min(most, room));
  const page = useMemo<Page>(() => ({ width, wide: width / scale >= WIDE, pad: 24 }), [width, scale]);
  return (
    <PageArea page={page}>
      <View style={{ paddingStart: start, paddingEnd: end }}>
        {above}
        <View {...measured} {...slides} style={{ width: '100%', maxWidth: most, ...(from === null ? { alignSelf: 'center' } : { marginStart: from }) }}>
          {children}
        </View>
      </View>
    </PageArea>
  );
}

/** In a window this narrow for its text, a title that grew as far as it may has no room for a word like "commitments". */
const NARROW = 170;

/** The widest a line of words is read with ease. */
const LINE = 720;
/** Words somebody wrote that are more than this take more than about four lines of a title, and have the next size. */
const MOST = { phone: 90, other: 190 };

/** The way back, with the air to the name after it. */
const BACK = 44 + 18;

/** What a page leaves over its head, beside it, and between it and the first tile. */
export function useHeadRoom(): { over: number; sides: number; under: number } {
  const { layout, window } = useLook();
  if (layout !== 'phone') return { over: 28, sides: 4, under: 20 };
  return { over: 12, sides: 6, under: window.height <= 600 ? 12 : 18 };
}

/** The line a page starts with: what it says, quieter what stands under it, and at its end the question field. */
export function PageHead(props: PageHeadProps) {
  const { over, sides, under } = useHeadRoom();
  return (
    <View style={{ paddingTop: over, paddingHorizontal: sides, paddingBottom: under }}>
      <HeadRow {...props} />
    </View>
  );
}

/** What stands under the title may be long and come late, so it takes more lines there and never sends the field under it. The two have this much at least. */
const BESIDE = 280;

/** The head itself, without its room: a page that says one thing fills it with its large thing. */
export function HeadRow({ on, title, record = false, stands, line, awaits = false, below, back, onAsk, end, landing, live = false }: Omit<PageHeadProps, 'title' | 'line'> & { title: ReactNode; line?: ReactNode; /** The key `useLanding` finds the title by. */ landing?: string; /** What it says changes while it is read, and is told. */ live?: boolean }) {
  const { layout, letters, locale, scale, window } = useLook();
  const { width } = usePage();
  const node = usePlace<TextNode>(landing);
  const phone = layout === 'phone';
  // With larger text a phone has no room for a long word beside the date or the way back: the title has a line of its own.
  const own = phone && scale >= 1.25;
  const long = record && typeof title === 'string' && title.length > MOST[phone ? 'phone' : 'other'];
  const as = long ? 'title' : 'lead';
  // What stands at the end goes under a name whose longest word would break beside it.
  const word = record && typeof title === 'string' ? Math.max(...title.split(/\s+/).map((one) => estimateTextWidth(one, styleOf(as, locale, layout).size * growthOf(as, scale)))) : 0;
  // The field needs its own words and the title's beside it.
  const asks = !!onAsk && !phone && width / scale >= 640;
  return (
    <View style={{ flexDirection: 'row', flexWrap: phone && !own ? 'nowrap' : 'wrap', alignItems: 'center', columnGap: phone ? 14 : 18, rowGap: 14 }}>
      {back}
      {on ? <RoundDate on={on} /> : null}
      {/* A long name takes more lines beside the way back, and never a place under it. */}
      <View aria-live={live ? 'polite' : undefined} style={{ flexShrink: 1, flexGrow: 1, minWidth: 0, ...(own ? { flexBasis: '100%' } : record ? { flexBasis: 0, minWidth: Math.max(0, Math.min(word, width - (back ? BACK : 0))) } : typeof title === 'string' && title.length > 60 ? { flexBasis: 320 * scale } : below && !phone ? { flexBasis: BESIDE * scale } : null) }}>
        <Words ref={node} as={as} heading={1} landing={!!landing} grows={window.width / scale < NARROW ? 1.25 : undefined} {...(record ? { record: 'whole' as const } : null)}>
          {title}
        </Words>
        {stands || line ? (
          <Words tone="mute" balance style={{ marginTop: 3, maxWidth: LINE * scale }}>
            {stands ? (
              <Words tone="ink" weight="500">
                {stands}
              </Words>
            ) : null}
            {stands && line ? ' · ' : null}
            {line}
          </Words>
        ) : awaits ? (
          <View style={{ marginTop: 3, height: letters('body').lineHeight }} />
        ) : null}
        {below}
      </View>
      {asks ? <AskPill onAsk={onAsk} width={width / scale >= WIDE ? 320 : 248} /> : null}
      {end}
    </View>
  );
}

/** The day in a round, with its month, so that it is never read as one more count. The line beside it says the whole date, so a screen reader passes over it. */
export function RoundDate({ on }: { on: string }) {
  const { layout, locale, c } = useLook();
  const { line } = useTiled();
  const phone = layout === 'phone';
  const across = phone ? 54 : 64;
  return (
    <View aria-hidden style={[{ width: across, height: across, borderRadius: across / 2, flexShrink: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: c.paper }, line ? edge(line) : null]}>
      <Digits size="round">{formatNumber(locale, Number(on.slice(8, 10)))}</Digits>
      <Words as="small" tone="mute" grows={FIGURE_GROWS} align="center" style={{ marginTop: phone ? -4 : -2 }}>
        {formatDate(locale, on, 'month')}
      </Words>
    </View>
  );
}

/** Looks like the field it opens: Deputy's panel, with the cursor in its own. */
function AskPill({ onAsk, width }: { onAsk: () => void; width: number }) {
  const { c, locale } = useLook();
  const { line, softHover } = useTiled();
  return (
    <Target
      to={{ onPress: onAsk }}
      {...domProps({ 'aria-haspopup': 'dialog', 'aria-keyshortcuts': DEPUTY_KEYS })}
      style={({ hovered }) => [{ minHeight: 52, width, maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 8, borderRadius: 26, ...corner, backgroundColor: hovered && !line ? softHover : c.paper }, line ? edge(line) : null]}
    >
      <View {...stoneMark('home')}>
        <DeputyStone size={22} />
      </View>
      <Words tone="mute" style={{ flex: 1 }}>
        {tileWords(locale).ask}
      </Words>
      <Keys of={DEPUTY_KEYS} />
    </Target>
  );
}
