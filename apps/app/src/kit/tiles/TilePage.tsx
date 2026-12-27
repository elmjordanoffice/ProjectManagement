import { useMemo } from 'react';
import { ScrollView, View } from 'react-native';
import { corner, FIGURE_GROWS, pageLight, tilePlace, TILES_MOST, WIDE } from '@almodeer/tokens';
import { formatDate, formatNumber, tileWords } from '@almodeer/i18n';
import { DeputyStone } from '../../ui/DeputyStone';
import { domProps } from '../../ui/web';
import { PageArea, usePage, type Page } from '../Brief';
import { edge } from '../edge';
import { DEPUTY_KEYS } from '../frame/DeputyButton';
import { slides } from '../frame/useAside';
import { FrameTop, useInFrame, useScroller } from '../frame/FrameTop';
import type { InFrame } from '../frame/contract';
import { Keys } from '../frame/Keys';
import { useKeptClear } from '../frame/room';
import { stoneMark } from '../frame/stoneMark';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import type { PageHeadProps, TilePageProps } from './contract';
import { Digits } from './Figure';
import { OnTile, TileLetters, useTiled } from './look';
import { TileGrid } from './Tile';
import { useRealWidth } from './useRealWidth';

/** For a page of tiles, in the place of `useInFrame`: a phone's bar then stands on the same ground as the page does. */
export function useTilesInFrame(page: InFrame): void {
  const { appearance } = useLook();
  useInFrame({ ...page, quiet: appearance === 'light', lit: true });
}

/** A page of tiles. It fills the window under the bars, holds its light in the corners while it scrolls, and is never wider than its tiles can be read across. */
export function TilePage(props: TilePageProps) {
  return (
    <TileLetters>
      <OnTile tone="plain">
        <Whole {...props} />
      </OnTile>
    </TileLetters>
  );
}

function Whole({ head, children, scrollRef }: TilePageProps) {
  const { appearance, dir, frame, layout, plain, rtl, scale, window } = useLook();
  const { under } = useTiled();
  const { start, end } = tilePlace[frame];
  const scroller = useScroller(scrollRef);
  const kept = useKeptClear();
  const phone = layout === 'phone';
  const { width, ...measured } = useRealWidth(Math.min(TILES_MOST, window.width - start - end));
  const page = useMemo<Page>(() => ({ width, wide: width / scale >= WIDE, pad: 24 }), [width, scale]);
  const light = plain ? undefined : pageLight(appearance, window, rtl);
  return (
    <PageArea page={page}>
      <View style={{ flex: 1, backgroundColor: under, direction: dir }}>
        {light ? <View aria-hidden pointerEvents="none" style={{ position: 'absolute', top: 0, start: 0, width: window.width, height: window.height, backgroundImage: light }} /> : null}
        <ScrollView ref={scroller} style={[{ flex: 1 }, kept]} contentContainerStyle={{ flexGrow: 1, paddingStart: start, paddingEnd: end, paddingBottom: phone ? 128 : 48 }}>
          {phone ? <FrameTop inset={6} /> : null}
          <View {...measured} {...slides} style={{ width: '100%', maxWidth: TILES_MOST, alignSelf: 'center' }}>
            {head}
            <TileGrid>{children}</TileGrid>
          </View>
        </ScrollView>
      </View>
    </PageArea>
  );
}

/** In a window this narrow for its text, a title that grew as far as it may has no room for a word like "commitments". */
const NARROW = 170;

/** The line a page starts with: what it says, quieter what stands under it, and at its end the question field. */
export function PageHead({ on, title, record = false, stands, line, back, onAsk, end }: PageHeadProps) {
  const { layout, scale, window } = useLook();
  const { width } = usePage();
  const phone = layout === 'phone';
  const low = phone && window.height <= 600;
  // With larger text a phone has no room for a long word beside the date or the way back: the title has a line of its own.
  const own = phone && scale >= 1.25;
  // The field needs its own words and the title's beside it.
  const asks = !!onAsk && !phone && width / scale >= 640;
  return (
    <View style={{ flexDirection: 'row', flexWrap: phone && !own ? 'nowrap' : 'wrap', alignItems: 'center', columnGap: phone ? 14 : 18, rowGap: 14, paddingTop: phone ? 12 : 28, paddingHorizontal: phone ? 6 : 4, paddingBottom: low ? 12 : phone ? 18 : 20 }}>
      {back}
      {on ? <RoundDate on={on} /> : null}
      {/* A long name takes more lines beside the way back, and never a place under it. */}
      <View style={{ flexShrink: 1, flexGrow: 1, minWidth: 0, ...(own ? { flexBasis: '100%' } : record ? { flexBasis: 0 } : null) }}>
        <Words as="lead" heading={1} grows={window.width / scale < NARROW ? 1.25 : undefined} {...(record ? { record: 'whole' as const } : null)}>
          {title}
        </Words>
        {stands || line ? (
          <Words tone="mute" style={{ marginTop: 3 }}>
            {stands ? (
              <Words tone="ink" weight="500">
                {stands}
              </Words>
            ) : null}
            {stands && line ? ' · ' : null}
            {line}
          </Words>
        ) : null}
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
