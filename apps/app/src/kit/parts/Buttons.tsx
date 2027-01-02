import { createContext, useContext, useEffect, useId, useState, useSyncExternalStore, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { partsWords } from '@almodeer/i18n';
import { actionArrow, corners, litAction, movement } from '@almodeer/tokens';
import { Icon } from '../../ui/Icon';
import { ArrowRightIcon, CheckIcon } from '../../ui/icons';
import { Spinner } from '../../ui/Spinner';
import { domProps, isWeb, OFF_PAPER, web } from '../../ui/web';
import { edge, lined } from '../edge';
import { moves } from '../frame/smooth';
import type { Press, Way } from '../hand';
import { InPanel } from '../inPanel';
import { useLook } from '../look';
import { useFaded } from '../pictured';
import { Target, type TargetNode } from '../Target';
import { useInTile, type Tiled } from '../tiles/look';
import { ways } from '../ways';
import { Words, type TextNode } from '../Words';
import type { ActProps, DoneProps, GoProps, SecondProps } from './contract';
import { usePlace } from './landing';
import { Yields } from './Yields';

/** Whether these actions stand beside each other. Each is then on the middle of their line; alone in a column, it is as wide as its words. In a `centred` line its words are at the middle of what is pressed, too, and at a row's `end` they end where the row does. */
export const Beside = createContext<boolean | 'centred' | 'end' | 'pair'>(false);

/** The orange actions in the panel. While there is one, the page's own stands back as an outline, so there are never two. */
let held = 0;
const watching = new Set<() => void>();
const watch = (changed: () => void) => {
  watching.add(changed);
  return () => watching.delete(changed);
};
const hold = (by: 1 | -1) => {
  held += by;
  for (const changed of watching) changed();
};
/** One that goes with its panel is seen for as long as the panel is. The page's own comes back after that, and never where the page is going too. */
const GOES = Math.max(moves.panel.closes, moves.sheet.closes) * 1000;
const goes = () => void setTimeout(() => ways.arrived(() => hold(-1)), GOES);

const nothing = () => undefined;

/** A button that stays in, said on the web and in the apps alike. */
export const pressedIn = (on: boolean) => (isWeb ? { 'aria-pressed': on } : { 'aria-selected': on }) as object;

/** The one action: orange, and never more than one of it on the screen. */
export function Go({ notYet: lacks, ...rest }: GoProps) {
  // While its press is being answered nothing is asked for: what was saved may have come back already, and then nothing seems changed.
  const notYet = rest.waiting ? null : lacks;
  const inPanel = useContext(InPanel);
  const other = useSyncExternalStore(watch, () => held > 0, () => false);
  const orange = !notYet;
  useEffect(() => {
    if (!inPanel || !orange) return;
    hold(1);
    return goes;
  }, [inPanel, orange]);
  return <Button {...rest} notYet={notYet} look={notYet ? 'off' : other && !inPanel ? 'line' : 'go'} />;
}

/** The outlined one, of the same size. */
export function Second(props: SecondProps) {
  return <Button {...props} look="line" />;
}

/** On a tile the second button is a soft patch, not an outline: a tile has no lines. With more contrast asked for it has one. */
const patch = ({ soft, softHover, line }: Tiled, hovered: boolean): ViewStyle => ({ backgroundColor: hovered ? softHover : soft, ...(line ? edge(line) : null) });

/** The one action is this high on every tile, and on the lead tile, where it has an arrow in its own round, so is what stands beside it. */
const LED = { height: 52, arrow: 38 } as const;

/** An answer that comes sooner needs no sign that it is on its way. */
const SPINS_AFTER = 500;

/** Whether the first press is still being answered, and not at once. */
function useSpins(waiting: boolean) {
  const [long, setLong] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const wait = setTimeout(() => setLong(true), SPINS_AFTER);
    return () => {
      clearTimeout(wait);
      setLong(false);
    };
  }, [waiting]);
  return waiting && long;
}

/** Between two things in a button. */
const BETWEEN = 8;
/**
 * While a button waits, its spinner turns in the room at the button's own side, `apart` from the words, which give way a
 * little so that both are in the middle. The button is as wide as it was, and what stands beside it doesn't move. In a button
 * with an arrow it turns in the arrow's place.
 */
const TURNS = { small: { size: 11, apart: 4, gives: 6 }, other: { size: 14, apart: 6, gives: 7 } } as const;

function Button({ look: asked, children, wide = false, small = false, on, opens, waiting = false, notYet, whyAt, missing, said, landing, arrow = false, ...to }: GoProps & { look: 'go' | 'line' | 'off' }) {
  const { appearance, c, layout, rtl, still } = useLook();
  const spins = useSpins(waiting);
  const faded = useFaded();
  const look = faded ? 'line' : asked;
  const tile = useInTile();
  const inPanel = useContext(InPanel);
  const led = tile?.tone === 'lead';
  const beside = useContext(Beside);
  // The one action has one height on tiles, whether it stands back for a panel's or not, and so has the quiet one that makes a pair with it.
  const tall = led || (beside === 'pair' && !small) || (!!tile && tile.within !== 'ground' && asked !== 'line' && !small && !inPanel);
  // On a phone the lead tile's buttons are as wide as it is, under each other.
  const across = wide || (led && layout === 'phone');
  const own = useId();
  const why = whyAt ?? own;
  const node = usePlace<TargetNode>(landing);
  const mark = look === 'go' ? actionArrow.mark : c.ink;
  const turns = spins && !arrow ? TURNS[small ? 'small' : 'other'] : null;
  const giveWay = turns ? { transform: [{ translateX: rtl ? -turns.gives : turns.gives }] } : null;
  const button = (
    <Target
      ref={node}
      // The first press is still being answered, so a second does nothing. It keeps its words, its colour and its place.
      to={waiting ? { onPress: nothing } : (to as Press)}
      off={!!notYet}
      lacks={missing}
      gives={!waiting}
      aria-label={said}
      aria-expanded={opens?.open}
      {...(on === undefined ? null : pressedIn(on))}
      aria-busy={waiting || undefined}
      {...(look === 'go' && isWeb ? { dataSet: { go: '', paper: 'off' } } : OFF_PAPER)}
      accessibilityHint={notYet ?? undefined}
      {...domProps({ 'aria-describedby': notYet ? why : undefined, 'aria-haspopup': opens && 'menu' in opens ? 'menu' : undefined, 'aria-controls': opens?.open && 'id' in opens ? opens.id : undefined })}
      style={({ hovered }) => [
        {
          minHeight: small ? (layout === 'desktop' ? 36 : 44) : tall ? LED.height : layout === 'phone' && !tile ? 50 : 44,
          paddingVertical: small ? 6 : arrow ? 7 : 9,
          paddingHorizontal: small ? 14 : tall ? 24 : 20,
          ...(arrow ? { paddingStart: 24, paddingEnd: 7 } : null),
          borderRadius: corners.full,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: arrow ? 'space-between' : 'center',
          gap: arrow ? 14 : BETWEEN,
          // Beside the one action it is as high as that.
          alignSelf: across || (beside === true && tile && !small) ? 'stretch' : beside ? 'auto' : 'flex-start',
          maxWidth: '100%',
          zIndex: 2,
        },
        look === 'go' ? { backgroundColor: hovered ? c.accentHover : c.accent, backgroundImage: hovered ? litAction[appearance].held : litAction[appearance].ground, boxShadow: litAction[appearance].edges, ...lined() } : on ? { backgroundColor: c.ink, ...lined(3) } : look === 'line' ? (tile ? patch(tile, hovered) : edge(hovered ? c.ink : c.control)) : { backgroundColor: c.fill, ...lined() },
        faded,
      ]}
    >
      {turns ? (
        <View style={[{ width: turns.size, flexShrink: 0, marginStart: -turns.size - turns.apart, marginEnd: turns.apart - BETWEEN }, giveWay]}>
          <Spinner color={look === 'go' ? c.onAccent : c.ink} label={null} size={turns.size} />
        </View>
      ) : null}
      <Words as={small ? 'note' : 'body'} weight="600" tight={!small} align={arrow ? 'start' : 'center'} tone={look === 'go' ? 'onAccent' : on ? 'paper' : look === 'line' ? 'ink' : 'mute'} style={arrow && across ? { flex: 1 } : [{ flexShrink: 1 }, giveWay, web({ transitionProperty: 'transform', transitionDuration: still ? '0ms' : `${movement.quick}ms` })]}>
        {children}
      </Words>
      {arrow ? (
        <View style={{ width: LED.arrow, height: LED.arrow, borderRadius: LED.arrow / 2, flexShrink: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: look === 'go' ? actionArrow.ground : tile?.softHover }}>
          {spins ? <Spinner color={mark} label={null} /> : <Icon icon={ArrowRightIcon} weight="bold" directional size={16} color={mark} />}
        </View>
      ) : null}
    </Target>
  );
  if (!notYet || whyAt)
    return (
      <Yields look={look} still={still} of={node}>
        {button}
      </Yields>
    );
  return (
    <View style={across ? { gap: 8, maxWidth: '100%' } : { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, rowGap: 6, maxWidth: '100%' }}>
      {button}
      <Words as="note" tone="mute" id={why} align={across ? 'center' : 'start'} style={{ flexShrink: 1 }}>
        {notYet}
      </Words>
    </View>
  );
}

/** From before the words to past them, by its own width: the dark part is two fifths of the line. */
const runs = (way: 1 | -1) => ({ from: { transform: [{ translateX: `${-100 * way}%` as const }] }, to: { transform: [{ translateX: `${250 * way}%` as const }] } });
const RUNS = { ltr: runs(1), rtl: runs(-1) };

/** While a plain action waits, its line runs in the place where it stood: it has no room at its side for a spinner. Where less motion is asked for, a part of it is dark. */
function RunningLine() {
  const { c, dir, still } = useLook();
  return (
    <View aria-hidden style={{ position: 'absolute', start: 0, end: 0, bottom: -2, height: 2, overflow: 'hidden', backgroundColor: c.control }}>
      <Animated.View style={[{ position: 'absolute', start: 0, width: '40%', height: 2, backgroundColor: c.ink }, still ? null : { animationName: RUNS[dir], animationDuration: 1100, animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out' }]} />
    </View>
  );
}

/** A plain action: ink words with a line under them. */
export function Act({ children, small = false, icon, opens, on, said, landing, leaves, about, waiting = false, ends = false, ...to }: ActProps & {
  /** It only hands its place on: "Undo". */
  leaves?: boolean;
  /** What it is about, heard after its own word where several stand together, with the id those words have on the page. */
  about?: { id: string; words: string };
  /** The first press is still being answered. */
  waiting?: boolean;
  /** It stands at the end of a line, so a word shorter than its target ends where the line does. */
  ends?: boolean;
}) {
  const { c, rtl } = useLook();
  const spins = useSpins(waiting);
  const beside = useContext(Beside);
  const node = usePlace<TargetNode>(landing, { leaves });
  return (
    <Target
      ref={node}
      to={waiting ? { onPress: nothing } : (to as Press)}
      {...OFF_PAPER}
      aria-label={said}
      aria-busy={waiting || undefined}
      aria-expanded={opens?.open}
      accessibilityHint={about?.words}
      {...domProps({ 'aria-describedby': about?.id, 'aria-haspopup': opens && 'menu' in opens ? 'menu' : undefined, 'aria-controls': opens?.open && 'id' in opens ? opens.id : undefined })}
      {...(on === undefined ? null : pressedIn(on))}
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: ends || beside === 'end' ? 'flex-end' : beside === 'centred' ? 'center' : 'flex-start', gap: 8, minHeight: 44, minWidth: 44, maxWidth: '100%', alignSelf: beside === 'end' ? 'flex-end' : beside ? 'auto' : 'flex-start', zIndex: 2 }}
    >
      {({ hovered }) => (
        <>
          {icon ? <Icon icon={icon} weight="bold" size={small ? 14 : 16} color={c.ink} /> : null}
          <View style={{ flexShrink: 1 }}>
            <Words as={small ? 'note' : 'body'} weight="600" tight={!small} style={spins ? null : [{ textDecorationLine: 'underline', textDecorationColor: hovered ? c.ink : c.control }, web({ textDecorationThickness: '1.5px', textUnderlineOffset: rtl ? '7px' : '5px' })]}>
              {children}
            </Words>
            {spins ? <RunningLine /> : null}
          </View>
        </>
      )}
    </Target>
  );
}

/** A way on that a page hands over as its words and where they lead. */
export function WayOut({ way, small }: { way: Way; small?: boolean }) {
  const { words, said, ...to } = way;
  return (
    <Act small={small} said={said} {...(to as Press)}>
      {words}
    </Act>
  );
}

/** Actions beside each other, 24 apart. They take lines of their own where a line is too narrow. */
export function Acts({ centred = false, close = false, pair = false, children }: { centred?: boolean; /** On a card beside a paper, where three small ones share a line. */ close?: boolean; /** A page's orange button and the quiet one beside it. */ pair?: boolean; children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: centred ? 'center' : 'flex-start', columnGap: pair ? 12 : close ? 16 : 24, rowGap: close ? 0 : pair ? 10 : 8, maxWidth: '100%' }}>
      <Beside.Provider value={centred ? 'centred' : pair ? 'pair' : true}>{children}</Beside.Provider>
    </View>
  );
}

/**
 * What stands between a row and its link, or between the row and a button at its end: it holds nothing of its own up, so the
 * link's whole-row target covers all of it and what is pressed by itself in the row stands above that.
 */
export const LEVEL = [{ position: 'static' as const }, web({ zIndex: 'auto' })];

/** An action at the end of a row, whose words end where the row does, however short they are. */
export const AtEnd = ({ children }: { children: ReactNode }) => (
  <View style={[LEVEL, { alignItems: 'flex-end', maxWidth: '100%' }]}>
    <Beside.Provider value="end">{children}</Beside.Provider>
  </View>
);

/** What a press did, in the place of the button, with the way back. The keyboard lands on the words, which reads them. */
export function Done({ words, undo, landing }: DoneProps) {
  const { c, locale, scale } = useLook();
  const node = usePlace<TextNode>(landing);
  const about = { id: useId(), words };
  return (
    <Acts>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, flexShrink: 1 }}>
        <Icon icon={CheckIcon} weight="bold" size={16 * scale} color={c.ink} />
        <Words weight="600" landing ref={node} id={about.id} style={{ flexShrink: 1 }}>
          {words}
        </Words>
      </View>
      {undo ? (
        <Act small onPress={undo} landing={landing} leaves about={about}>
          {partsWords(locale).undo}
        </Act>
      ) : null}
    </Acts>
  );
}
