import { createContext, useContext, useEffect, useId, useState, useSyncExternalStore, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { partsWords } from '@almodeer/i18n';
import { corners, litAction } from '@almodeer/tokens';
import { Icon } from '../../ui/Icon';
import { CheckIcon } from '../../ui/icons';
import { domProps, isWeb, web } from '../../ui/web';
import { edge } from '../edge';
import type { Press, Way } from '../hand';
import { useLook } from '../look';
import { Target, type TargetNode } from '../Target';
import { Words, type TextNode } from '../Words';
import type { ActProps, DoneProps, GoProps, SecondProps } from './contract';
import { usePlace } from './landing';

/** Whether these actions stand beside each other. Each is then on the middle of their line; alone in a column, it is as wide as its words. In a `centred` line its words are at the middle of what is pressed, too. */
const Beside = createContext<boolean | 'centred'>(false);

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

function Button({ look, children, wide = false, waiting = false, notYet, said, landing, ...to }: GoProps & { look: 'go' | 'line' | 'off' }) {
  const { c, layout } = useLook();
  const beside = useContext(Beside);
  const why = useId();
  const node = usePlace<TargetNode>(landing);
  const button = (
    <Target
      ref={node}
      // The first press is still being answered, so a second does nothing. It keeps its words, its colour and its place.
      to={waiting ? { onPress: nothing } : (to as Press)}
      off={!!notYet}
      gives={!waiting}
      aria-label={said}
      aria-busy={waiting || undefined}
      accessibilityHint={notYet ?? undefined}
      {...domProps({ 'aria-describedby': notYet ? why : undefined })}
      style={({ hovered }) => [
        {
          minHeight: layout === 'phone' ? 50 : 44,
          paddingVertical: 9,
          paddingHorizontal: 20,
          borderRadius: corners.full,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          alignSelf: wide ? 'stretch' : beside ? 'auto' : 'flex-start',
          maxWidth: '100%',
          zIndex: 2,
        },
        look === 'go' ? { backgroundColor: hovered ? c.accentHover : c.accent, backgroundImage: hovered ? litAction.held : litAction.ground, boxShadow: litAction.edges } : look === 'line' ? edge(hovered ? c.ink : c.control) : { backgroundColor: c.fill },
      ]}
    >
      {waiting ? <Spinner colour={look === 'go' ? c.onAccent : c.ink} /> : null}
      <Words weight="600" tight align="center" tone={look === 'go' ? 'onAccent' : look === 'line' ? 'ink' : 'mute'} style={{ flexShrink: 1 }}>
        {children}
      </Words>
    </Target>
  );
  if (!notYet) return button;
  return (
    <View style={wide ? { gap: 8 } : { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, rowGap: 6 }}>
      {button}
      <Words as="note" tone="mute" id={why} align={wide ? 'center' : 'start'} style={{ flexShrink: 1 }}>
        {notYet}
      </Words>
    </View>
  );
}

const turn = { to: { transform: [{ rotate: '360deg' }] } };

/** An answer that comes sooner needs no sign that it is on its way. */
const SPINS_AFTER = 500;

/** Something is being done, and not at once. It turns; where less motion is asked for it stands. */
function Spinner({ colour }: { colour: string }) {
  const { still } = useLook();
  const [long, setLong] = useState(false);
  useEffect(() => {
    const wait = setTimeout(() => setLong(true), SPINS_AFTER);
    return () => clearTimeout(wait);
  }, []);
  if (!long) return null;
  return (
    <Animated.View aria-hidden style={[{ width: 20, height: 20 }, still ? null : { animationName: turn, animationDuration: 800, animationIterationCount: 'infinite', animationTimingFunction: 'linear' }]}>
      <Svg width={20} height={20} viewBox="0 0 20 20">
        <Circle cx={10} cy={10} r={7.5} stroke={colour} strokeWidth={2} strokeOpacity={0.3} fill="none" />
        <Circle cx={10} cy={10} r={7.5} stroke={colour} strokeWidth={2} strokeLinecap="round" strokeDasharray="14 40" fill="none" />
      </Svg>
    </Animated.View>
  );
}

/** A plain action: ink words with a line under them. */
export function Act({ children, small = false, opens, on, said, landing, leaves, waiting = false, ...to }: ActProps & {
  /** It only hands its place on: "Undo". */
  leaves?: boolean;
  /** The first press is still being answered. */
  waiting?: boolean;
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
      {...domProps({ 'aria-controls': opens?.open ? opens.id : undefined })}
      {...(on === undefined ? null : pressedIn(on))}
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: beside === 'centred' ? 'center' : 'flex-start', gap: 8, minHeight: 44, minWidth: 44, maxWidth: '100%', alignSelf: beside ? 'auto' : 'flex-start', zIndex: 2 }}
    >
      {({ hovered }) => (
        <>
          {waiting ? <Spinner colour={c.ink} /> : null}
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
export function Acts({ centred = false, children }: { centred?: boolean; children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: centred ? 'center' : 'flex-start', columnGap: 24, rowGap: 8, maxWidth: '100%' }}>
      <Beside.Provider value={centred ? 'centred' : true}>{children}</Beside.Provider>
    </View>
  );
}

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
