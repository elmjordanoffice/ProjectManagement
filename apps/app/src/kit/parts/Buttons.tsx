import { createContext, useContext, useEffect, useId, useState, useSyncExternalStore, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import { partsWords } from '@almodeer/i18n';
import { actionArrow, corners, litAction } from '@almodeer/tokens';
import { Icon } from '../../ui/Icon';
import { ArrowRightIcon, CheckIcon } from '../../ui/icons';
import { Spinner } from '../../ui/Spinner';
import { domProps, isWeb, web } from '../../ui/web';
import { edge } from '../edge';
import type { Press, Way } from '../hand';
import { useLook } from '../look';
import { Target, type TargetNode } from '../Target';
import { useInTile, type Tiled } from '../tiles/look';
import { Words, type TextNode } from '../Words';
import type { ActProps, DoneProps, GoProps, SecondProps } from './contract';
import { usePlace } from './landing';

/** Whether these actions stand beside each other. Each is then on the middle of their line; alone in a column, it is as wide as its words. In a `centred` line its words are at the middle of what is pressed, too, and at a row's `end` they end where the row does. */
const Beside = createContext<boolean | 'centred' | 'end'>(false);

/** Whether these parts stand in the panel. */
export const InPanel = createContext(false);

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

const nothing = () => undefined;

/** A button that stays in, said on the web and in the apps alike. */
export const pressedIn = (on: boolean) => (isWeb ? { 'aria-pressed': on } : { 'aria-selected': on }) as object;

/** The one action: orange, and never more than one of it on the screen. */
export function Go({ notYet, ...rest }: GoProps) {
  const inPanel = useContext(InPanel);
  const other = useSyncExternalStore(watch, () => held > 0, () => false);
  const orange = !notYet;
  useEffect(() => {
    if (!inPanel || !orange) return;
    hold(1);
    return () => hold(-1);
  }, [inPanel, orange]);
  return <Button {...rest} notYet={notYet} look={notYet ? 'off' : other && !inPanel ? 'line' : 'go'} />;
}

/** The outlined one, of the same size. */
export function Second(props: SecondProps) {
  return <Button {...props} look="line" />;
}

/** On a tile the second button is a soft patch, not an outline: a tile has no lines. With more contrast asked for it has one. */
const patch = ({ soft, softHover, line }: Tiled, hovered: boolean): ViewStyle => ({ backgroundColor: hovered ? softHover : soft, ...(line ? edge(line) : null) });

/** The lead tile's two buttons are this high, with room in the first for its arrow. */
const LED = { height: 52, arrow: 38 } as const;

function Button({ look, children, wide = false, small = false, on, waiting = false, notYet, missing, said, landing, arrow = false, ...to }: GoProps & { look: 'go' | 'line' | 'off' }) {
  const { appearance, c, layout } = useLook();
  const tile = useInTile();
  const led = tile?.tone === 'lead';
  // On a phone the lead tile's buttons are as wide as it is, under each other.
  const across = wide || (led && layout === 'phone');
  const beside = useContext(Beside);
  const why = useId();
  const node = usePlace<TargetNode>(landing);
  const button = (
    <Target
      ref={node}
      // The first press is still being answered, so a second does nothing. It keeps its words, its colour and its place.
      to={waiting ? { onPress: nothing } : (to as Press)}
      off={!!notYet}
      lacks={missing}
      gives={!waiting}
      aria-label={said}
      {...(on === undefined ? null : pressedIn(on))}
      aria-busy={waiting || undefined}
      accessibilityHint={notYet ?? undefined}
      {...domProps({ 'aria-describedby': notYet ? why : undefined })}
      style={({ hovered }) => [
        {
          minHeight: small ? (layout === 'desktop' ? 36 : 44) : led ? LED.height : layout === 'phone' && !tile ? 50 : 44,
          paddingVertical: small ? 6 : arrow ? 7 : 9,
          paddingHorizontal: small ? 14 : 20,
          ...(arrow ? { paddingStart: 24, paddingEnd: 7 } : null),
          borderRadius: corners.full,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: arrow ? 'space-between' : 'center',
          gap: arrow ? 14 : 8,
          alignSelf: across ? 'stretch' : beside ? 'auto' : 'flex-start',
          maxWidth: '100%',
          zIndex: 2,
        },
        look === 'go' ? { backgroundColor: hovered ? c.accentHover : c.accent, backgroundImage: hovered ? litAction[appearance].held : litAction[appearance].ground, boxShadow: litAction[appearance].edges } : on ? { backgroundColor: c.ink } : look === 'line' ? (tile ? patch(tile, hovered) : edge(hovered ? c.ink : c.control)) : { backgroundColor: c.fill },
      ]}
    >
      {waiting ? <Working colour={look === 'go' ? c.onAccent : c.ink} /> : null}
      <Words as={small ? 'note' : 'body'} weight="600" tight={!small} align={arrow ? 'start' : 'center'} tone={look === 'go' ? 'onAccent' : on ? 'paper' : look === 'line' ? 'ink' : 'mute'} style={arrow && across ? { flex: 1 } : { flexShrink: 1 }}>
        {children}
      </Words>
      {arrow ? (
        <View style={{ width: LED.arrow, height: LED.arrow, borderRadius: LED.arrow / 2, flexShrink: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: look === 'go' ? actionArrow.ground : tile?.softHover }}>
          <Icon icon={ArrowRightIcon} weight="bold" directional size={16} color={look === 'go' ? actionArrow.mark : c.ink} />
        </View>
      ) : null}
    </Target>
  );
  if (!notYet) return button;
  return (
    <View style={across ? { gap: 8, maxWidth: '100%' } : { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, rowGap: 6, maxWidth: '100%' }}>
      {button}
      <Words as="note" tone="mute" id={why} align={across ? 'center' : 'start'} style={{ flexShrink: 1 }}>
        {notYet}
      </Words>
    </View>
  );
}

/** An answer that comes sooner needs no sign that it is on its way. */
const SPINS_AFTER = 500;

/** Something is being done, and not at once. */
function Working({ colour }: { colour: string }) {
  const [long, setLong] = useState(false);
  useEffect(() => {
    const wait = setTimeout(() => setLong(true), SPINS_AFTER);
    return () => clearTimeout(wait);
  }, []);
  return long ? <Spinner color={colour} label={null} /> : null;
}

/** A plain action: ink words with a line under them. */
export function Act({ children, small = false, opens, on, said, landing, leaves, waiting = false, ends = false, ...to }: ActProps & {
  /** It only hands its place on: "Undo". */
  leaves?: boolean;
  /** The first press is still being answered. */
  waiting?: boolean;
  /** It stands at the end of a line, so a word shorter than its target ends where the line does. */
  ends?: boolean;
}) {
  const { c, rtl } = useLook();
  const beside = useContext(Beside);
  const node = usePlace<TargetNode>(landing, { leaves });
  return (
    <Target
      ref={node}
      to={waiting ? { onPress: nothing } : (to as Press)}
      aria-label={said}
      aria-busy={waiting || undefined}
      aria-expanded={opens?.open}
      {...domProps({ 'aria-haspopup': opens && 'menu' in opens ? 'menu' : undefined, 'aria-controls': opens?.open && 'id' in opens ? opens.id : undefined })}
      {...(on === undefined ? null : pressedIn(on))}
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: ends || beside === 'end' ? 'flex-end' : beside === 'centred' ? 'center' : 'flex-start', gap: 8, minHeight: 44, minWidth: 44, maxWidth: '100%', alignSelf: beside === 'end' ? 'flex-end' : beside ? 'auto' : 'flex-start', zIndex: 2 }}
    >
      {({ hovered }) => (
        <>
          {waiting ? <Working colour={c.ink} /> : null}
          <Words
            as={small ? 'note' : 'body'}
            weight="600"
            tight={!small}
            style={[{ flexShrink: 1, textDecorationLine: 'underline', textDecorationColor: hovered ? c.ink : c.control }, web({ textDecorationThickness: '1.5px', textUnderlineOffset: rtl ? '7px' : '5px' })]}
          >
            {children}
          </Words>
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
export function Acts({ centred = false, close = false, children }: { centred?: boolean; /** On a card beside a paper, where three small ones share a line. */ close?: boolean; children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: centred ? 'center' : 'flex-start', columnGap: close ? 16 : 24, rowGap: close ? 0 : 8, maxWidth: '100%' }}>
      <Beside.Provider value={centred ? 'centred' : true}>{children}</Beside.Provider>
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
  return (
    <Acts>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, flexShrink: 1 }}>
        <Icon icon={CheckIcon} weight="bold" size={16 * scale} color={c.ink} />
        <Words weight="600" landing ref={node} style={{ flexShrink: 1 }}>
          {words}
        </Words>
      </View>
      {undo ? (
        <Act small onPress={undo} landing={landing} leaves>
          {partsWords(locale).undo}
        </Act>
      ) : null}
    </Acts>
  );
}
