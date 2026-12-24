import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, View, type AccessibilityActionEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated from 'react-native-reanimated';
import { stoneWidth } from '@almodeer/charts';
import { partsWords } from '@almodeer/i18n';
import { corners, marks, movement } from '@almodeer/tokens';
import { Stone, Stones } from '../../drawings/marks';
import { domProps, isWeb, web } from '../../ui/web';
import { Ground } from '../Ground';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import { Done } from './Buttons';
import { useTabBarTop, useUnderBar, useWholeBars } from '../frame/room';
import type { DeckProps, StripProps } from './contract';
import type { KeyPress } from './Floating';
import { land, putOn, usePlace } from './landing';
import { Basis, LargeThing, spoken, Together } from './LargeThing';
import { together } from './lead';
import { useLeaving } from './leaving';
import { useTell } from './tell';
import { useWholeCard } from './Whole';

/** How something settled leaves, in 250 ms; where less motion is asked for it only fades. */
function useGoing() {
  const { still } = useLook();
  return { transitionProperty: still ? ['opacity' as const] : ['opacity' as const, 'marginEnd' as const], transitionDuration: still ? movement.reducedFade : movement.standard };
}

/** What needs this person: how many matters, and a stone for each in the page's order. At none it is gone. */
export function Strip({ matters }: StripProps) {
  const { locale, layout, scale } = useLook();
  const held = useLeaving(matters);
  const going = useGoing();
  if (!matters.length) return null;
  const gap = marks.stone.gap * scale;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', columnGap: 12, minHeight: 44 }}>
      <Words as={layout === 'phone' ? 'note' : 'body'} weight="500">
        {partsWords(locale).needs(matters.length)}
      </Words>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginEnd: -gap }}>
        {held.map(({ item, leaving }) => (
          <Animated.View key={item.id} style={[{ paddingEnd: gap, opacity: leaving ? 0 : 1, marginEnd: leaving ? -(stoneWidth(item.state) * scale + gap) : 0 }, going]}>
            <Stone state={item.state} />
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

/** The screen less this is a card, so the next one shows at the reading side. */
const BESIDE = 52;
const GAP = 12;
/** Over the line above the deck, under that line, and between a card and the tab bar. */
const [OVER, UNDER, CLEAR] = [8, 4, 8];
/** The line over the deck, where the count and the stones share it. */
const HEAD = 44;
/** Arabic stands one step smaller over a card, so its two lines hold. */
const ARABIC = 32 / 36;
/** A finger that comes in from the screen's own edge is on its way back, and doesn't move the deck. */
const EDGE = 24;
/** No scrolling for this long, and the deck has come to rest. */
const RESTS = 140;

const placeOf = (id: string) => `settled:${id}`;

/**
 * What needs this person on a phone, one matter in the hand. The stones over it say where in the deck that is, and are
 * its buttons; arrows move it too, so nothing needs a swipe, and a swipe never answers. A card that is settled leaves,
 * and what was done stays under the deck with its way back.
 */
export function Deck({ cards, settled = [] }: DeckProps) {
  const { columns, dir, locale, rtl, still, window } = useLook();
  const w = partsWords(locale);
  const tell = useTell();
  useWholeBars(true);
  const held = useLeaving(cards);
  const [asked, setAsked] = useState(0);
  const [head, setHead] = useState(HEAD);
  const at = Math.min(asked, Math.max(0, cards.length - 1));
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const deck = useRef<ComponentRef<typeof View>>(null);
  const step = window.width - BESIDE + GAP;
  // A card stands between the line over it and the tab bar, so that what can be done about it is seen whole.
  const room = window.height - useUnderBar() - OVER - head - UNDER - CLEAR - useTabBarTop();
  /** Where a press is taking it, so the cards it passes aren't named on the way. */
  const aim = useRef<number | null>(null);
  const rest = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const about = (i: number) => w.oneOf(i + 1, cards.length, spoken(cards[i]!.says));

  const go = (i: number, said = true) => {
    if (i === at || !cards[i]) return;
    aim.current = i;
    // In a browser the start of an Arabic row is 0 and what follows is below it.
    scroller.current?.scrollTo({ x: rtl && isWeb ? -i * step : i * step, animated: !still });
    setAsked(i);
    if (said) tell(about(i));
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const now = Math.max(0, Math.min(cards.length - 1, Math.round(Math.abs(e.nativeEvent.contentOffset.x) / step)));
    if (aim.current === null && now !== at) setAsked(now);
    clearTimeout(rest.current);
    rest.current = setTimeout(() => {
      if (aim.current === null && now !== told.current) tell(about(now));
      aim.current = null;
      told.current = now;
      setAsked(now);
    }, RESTS);
  };
  const told = useRef(0);
  useEffect(() => () => clearTimeout(rest.current), []);

  // A card that was settled gives the keyboard to what was done, and one that came back takes it again.
  const ids = cards.map((card) => card.id).join(' ');
  const done = settled.map((one) => one.id).join(' ');
  const was = useRef({ ids, done });
  useLayoutEffect(() => {
    const before = was.current;
    was.current = { ids, done };
    if (before.ids === ids) return;
    const [now, then, kept, undone] = [ids, before.ids, done, before.done].map((all) => all.split(' ').filter(Boolean)) as [string[], string[], string[], string[]];
    const gone = then.find((id) => !now.includes(id) && kept.includes(id));
    const back = now.findIndex((id) => !then.includes(id) && undone.includes(id));
    if (gone) {
      land(placeOf(gone));
      // What was done is read where the keyboard went. This says which card is in the hand now.
      if (cards.length) {
        told.current = at;
        tell(about(at));
      }
    }
    if (back >= 0) {
      told.current = back;
      setAsked(back);
      scroller.current?.scrollTo({ x: rtl && isWeb ? -back * step : back * step, animated: false });
      land(placeOf(now[back]!));
    }
  }, [ids, done, rtl, step]);

  const keys = (e: KeyPress & { target: unknown }) => {
    const on = rtl ? 'ArrowLeft' : 'ArrowRight';
    const back = rtl ? 'ArrowRight' : 'ArrowLeft';
    const from = e.target as HTMLElement;
    if ((e.key !== on && e.key !== back) || from.closest('input, textarea, [role="radiogroup"], [role="menu"]')) return;
    const next = at + (e.key === on ? 1 : -1);
    if (!cards[next]) return;
    e.preventDefault();
    const within = deck.current as unknown as HTMLElement;
    const dot = within.querySelectorAll<HTMLElement>('[data-dot]');
    // From a stone it goes to the next stone. From inside a card, which is closed off now, to the next card's heading.
    if (from.closest('[data-dot]')) {
      go(next);
      dot[next]?.focus();
      return;
    }
    go(next, false);
    const heading = within.querySelectorAll<HTMLElement>('[data-leaf]:not([data-leaving])')[next]?.querySelector<HTMLElement>('[role="heading"], h1, h2');
    setTimeout(() => heading && putOn(heading, true), 0);
  };

  const [sizes, setSizes] = useState<Record<string, number>>({});
  const needs = useCallback((id: string, size: number | null) => {
    setSizes(({ [id]: _, ...others }) => (size === null ? others : { ...others, [id]: size }));
  }, []);
  const most = locale === 'ar' ? ARABIC : 1;
  const size = Math.min(most, together(Object.values(sizes)));
  const lead = useMemo(() => ({ size, most, needs }), [size, most, needs]);

  const adjust = (e: AccessibilityActionEvent) => go(at + (e.nativeEvent.actionName === 'increment' ? 1 : -1));
  return (
    <View ref={deck} {...(isWeb ? ({ onKeyDown: keys } as object) : null)}>
      {cards.length ? (
        // Where the stones have no room beside the count they stand under it, on as many lines as they need.
        <View onLayout={(e) => setHead(e.nativeEvent.layout.height)} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', minHeight: HEAD }}>
          <Words as="note" weight="500" style={{ maxWidth: '100%' }}>
            {w.needs(cards.length)}
          </Words>
          {cards.length > 1 ? (
            <View
              {...(isWeb
                ? { role: 'group' as const, 'aria-label': w.deck.which }
                : {
                    accessible: true,
                    accessibilityRole: 'adjustable' as const,
                    accessibilityLabel: w.deck.label,
                    accessibilityValue: { text: about(at) },
                    accessibilityActions: [{ name: 'increment' }, { name: 'decrement' }],
                    onAccessibilityAction: adjust,
                  })}
              style={{ flexDirection: 'row', flexWrap: 'wrap', flexShrink: 1, marginHorizontal: -13 }}
            >
              {cards.map((card, i) => (
                <Dot key={card.id} state={card.state} on={i === at} label={about(i)} onPress={() => go(i)} />
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
      {held.length ? (
        <Together.Provider value={lead}>
          <View>
            <ScrollView
              ref={scroller}
              horizontal
              role="group"
              aria-label={w.deck.label}
              showsHorizontalScrollIndicator={false}
              onScroll={onScroll}
              onScrollBeginDrag={() => {
                aim.current = null;
              }}
              scrollEventThrottle={16}
              snapToInterval={step}
              snapToAlignment="start"
              decelerationRate="fast"
              disableIntervalMomentum
              style={[{ marginStart: -columns.start, marginEnd: -columns.end, direction: dir }, web({ scrollSnapType: still ? 'none' : 'x mandatory', scrollPaddingInline: `${columns.start}px`, scrollbarWidth: 'none' })]}
              contentContainerStyle={{ gap: GAP, paddingStart: columns.start, paddingEnd: BESIDE - columns.start, paddingTop: UNDER, paddingBottom: 26 }}
            >
              {held.map(({ item, leaving }) => (
                <Leaf key={item.id} card={item} room={room} leaving={leaving} first={item.id === held[0]!.item.id} on={!leaving && item.id === cards[at]?.id} />
              ))}
            </ScrollView>
            {isWeb
              ? (['start', 'end'] as const).map((side) => (
                  <View key={side} aria-hidden style={[{ position: 'absolute', top: 0, bottom: 0, width: EDGE, [side]: -columns[side] }, web({ touchAction: 'pan-y' })]} />
                ))
              : null}
          </View>
        </Together.Provider>
      ) : null}
      {settled.map(({ id, ...one }) => (
        <Done key={id} {...one} landing={placeOf(id)} />
      ))}
    </View>
  );
}

/** For the arrows to find the stones and the cards by, on the web. */
function marked(data: Record<string, string | undefined>): object | null {
  return isWeb ? { dataSet: data } : null;
}

/** A card's stone over the deck, and its button. */
function Dot({ state, on, label, onPress }: { state: DeckProps['cards'][number]['state']; on: boolean; label: string; onPress: () => void }) {
  const { c } = useLook();
  return (
    <Target to={{ onPress }} aria-label={label} {...domProps({ 'aria-current': on ? 'true' : undefined })} {...marked({ dot: '' })} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 18, alignItems: 'center', paddingBottom: 6, borderBottomWidth: 2, borderColor: on ? c.ink : 'transparent' }}>
        <Stones of={[state]} fixed />
      </View>
    </Target>
  );
}

/** One matter: its large words over its card, the proof on it and the action at the thumb. */
function Leaf({ card, room, first, on, leaving }: { card: DeckProps['cards'][number]; room: number; first: boolean; on: boolean; leaving: boolean }) {
  const { lift, letters, locale, still, window } = useLook();
  const width = window.width - BESIDE;
  const { says, proof, foot } = card;
  const place = usePlace<ComponentRef<typeof View>>(placeOf(card.id));
  // A card that isn't in the hand is out of reach of the keyboard and a screen reader.
  useLayoutEffect(() => {
    const leaf = isWeb ? (place.current as unknown as HTMLElement | null) : null;
    if (leaf) leaf.inert = !on;
  }, [on, place]);
  const line = letters('lead').lineHeight * (locale === 'ar' ? ARABIC : 1);
  const { basis, ...large } = says;
  const going = useGoing();
  const { height, body } = useWholeCard(room, { proof, foot });
  return (
    <Animated.View style={[{ width, opacity: leaving ? 0 : 1, marginEnd: leaving ? -(width + GAP) : 0 }, height, going, web({ scrollSnapAlign: leaving ? undefined : 'start', scrollSnapStop: 'always' })]}>
      <View
        ref={place}
        role="group"
        aria-label={spoken(says)}
        aria-hidden={!on}
        importantForAccessibility={on ? 'auto' : 'no-hide-descendants'}
        {...marked({ leaf: '', leaving: leaving ? '' : undefined })}
        style={[{ flex: 1 }, web({ outlineStyle: 'none' })]}
      >
        {/* Two lines are kept for every title, so every card starts at one height and its action is under the thumb. */}
        <Animated.View style={[{ minHeight: line * 2 + 14, paddingBottom: 14, opacity: on || leaving ? 1 : 0 }, { transitionProperty: 'opacity', transitionDuration: still ? 0 : movement.quick }]}>
          <LargeThing says={large} level={first ? 1 : 2} />
        </Animated.View>
        <Ground of="raised" style={{ flex: 1, borderRadius: corners.card, boxShadow: lift, paddingTop: 20, paddingHorizontal: 18, paddingBottom: 18 }}>
          {basis ? (
            <View style={{ marginBottom: 12 }}>
              <Basis of={basis} />
            </View>
          ) : null}
          {body}
        </Ground>
      </View>
    </Animated.View>
  );
}
