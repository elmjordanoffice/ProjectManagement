import { createContext, useContext, useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useSyncExternalStore, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Pressable, type GestureResponderEvent, type PressableProps, type PressableStateCallbackType, type StyleProp, type View, type ViewStyle } from 'react-native';
import { corner, movement } from '@almodeer/tokens';
import { isWeb, web } from '../ui/web';
import { bySpace } from './bySpace';
import { acted, pressIn } from '../lib/fromPanel';
import { useFollow } from './follow';
import type { Press } from './hand';
import { InPanel } from './inPanel';
import { useLook } from './look';
import { gone } from './parts/landing';
import { pressed } from './pressed';
import './pressLands';
import { useNow } from './useNow';
import { both, useNear } from './ways';
import { countedAs, whenOf, whereOf } from './where';

export interface TargetState {
  pressed: boolean;
  /** A pointer is over it, or what it opened is open. Nothing may be there only then. */
  hovered: boolean;
  /** The keyboard is on it. */
  focused: boolean;
  /** Its name is wanted beside its icon: a pointer or the keyboard is on it, and what it opened isn't open, which would lie under the name. */
  named: boolean;
}

/** What `ref` holds: something the keyboard can be put on. */
export type TargetNode = ComponentRef<typeof View>;

export interface TargetProps extends Omit<PressableProps, 'style' | 'children' | 'onPress' | 'disabled' | 'ref'> {
  /** What a press does. With an address it is a link, which can be opened in a tab of its own. */
  to: Press;
  /** It can't be pressed yet. It is still reached by the keyboard, so that the reason beside it is found. */
  off?: boolean;
  /** What a press does while it is `off`: it goes to what is missing. */
  lacks?: (() => void) | undefined;
  /** Where the ring of the keyboard stands: around it, or inside it where a list would cut it. `none` where the part draws its own. */
  ring?: 'around' | 'inside' | 'none';
  /** A button gives a little under a press. A row doesn't. */
  gives?: boolean;
  /** It is some of the words of a sentence, and runs on with them over as many lines as they need. */
  inWords?: boolean;
  style?: StyleProp<ViewStyle> | ((state: TargetState) => StyleProp<ViewStyle>);
  children?: ReactNode | ((state: TargetState) => ReactNode);
  ref?: Ref<TargetNode>;
}

/** In a table's row whatever is pressed is reached with the arrow keys, and only the row itself with Tab. */
export const ByArrows = createContext(false);

/**
 * Whether a press turns it over: the place a person is in, or the choice they made. Its ground and its words change together then, at
 * once: a ground that came after its words would leave them on their own colour, and what was pressed couldn't be read for a moment.
 */
const TURNS = ['aria-current', 'aria-pressed', 'aria-checked', 'aria-selected'] as const;
const turnsOver = (said: object): boolean => TURNS.some((state) => state in said);

type Click = GestureResponderEvent & { metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean; altKey?: boolean; button?: number };

/** A click meant for the browser itself: a new tab, a new window, a download. */
const forBrowser = (e: Click) => isWeb && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (e.button ?? 0) !== 0);

/** Whatever is pressed in the new look: every button, link, row and mark is one of these, so a pointer, a finger and the keyboard find them all alike. */
export function Target({ to, off = false, lacks, ring = 'around', gives = false, inWords = false, style, children, role, ref, ...rest }: TargetProps) {
  const { c, focusRing, keyboard, still } = useLook();
  const follow = useFollow();
  const link = to.href !== undefined;
  const byArrows = useContext(ByArrows);
  const panel = useContext(InPanel);
  const node = useRef<TargetNode>(null);
  const own = useId();
  const lit = useSyncExternalStore(pressed.listen, () => pressed.lit(own), () => false);
  useImperativeHandle(ref, () => node.current as TargetNode);
  useLayoutEffect(() => {
    const it = node.current;
    return () => gone(it);
  }, []);
  // On the web a Pressable says only its own `disabled`, and a disabled button can't be reached by the keyboard. So the
  // state is written here.
  useEffect(() => {
    if (!isWeb || !off) return;
    const element = node.current as unknown as HTMLElement | null;
    element?.setAttribute('aria-disabled', 'true');
    return () => element?.removeAttribute('aria-disabled');
  }, [off, link]);
  // A browser never breaks its own button over two lines, so in a sentence it is one by its role alone, written here.
  useLayoutEffect(() => {
    if (isWeb && inWords) (node.current as unknown as HTMLElement | null)?.setAttribute('role', 'button');
  }, [inWords]);
  const near = useNear(off ? undefined : to.href);
  const turns = turnsOver(rest) ? 0 : movement.quick;
  const read = (s: PressableStateCallbackType): TargetState => {
    const on = s as PressableStateCallbackType & { hovered?: boolean; focused?: boolean };
    const [over, focused] = [(on.hovered ?? false) && !off, (on.focused ?? false) && keyboard];
    return { pressed: s.pressed && !off, hovered: over || (lit && !off), focused, named: (over || focused) && !lit };
  };
  const press = useNow((e: GestureResponderEvent) => {
    if (pressed.twice(own, whenOf(e), rest, countedAs(e))) return e.preventDefault();
    pressed.note(own, node.current, whereOf(e), rest);
    if (link) {
      if (!off && forBrowser(e)) return;
      e.preventDefault();
    } else if (off) lacks?.();
    if (off) return;
    acted();
    if (panel) pressIn(panel, () => follow(to));
    else follow(to);
  });
  return (
    <Pressable
      ref={node}
      role={isWeb && inWords ? undefined : (role ?? (link ? 'link' : 'button'))}
      aria-disabled={off || undefined}
      tabIndex={byArrows ? -1 : undefined}
      {...(link ? ({ href: to.href } as object) : null)}
      {...both(near, rest)}
      {...((isWeb ? { onKeyDown: bySpace(press) } : {}) as object)}
      onPress={press}
      style={(s) => {
        const state = read(s);
        return [
          web({
            cursor: off ? 'default' : 'pointer',
            outlineStyle: 'none',
            transitionProperty: 'background-color, color, box-shadow, opacity, transform',
            transitionDuration: still ? '0ms' : `${turns}ms, ${turns}ms, ${movement.quick}ms, ${movement.quick}ms, ${movement.press}ms`,
          }),
          corner,
          inWords ? web({ display: 'inline' }) : null,
          state.focused && ring !== 'none' ? { borderRadius: 6 } : null,
          typeof style === 'function' ? style(state) : style,
          state.focused && ring !== 'none' ? { outlineStyle: 'solid', outlineWidth: focusRing, outlineColor: c.focus, outlineOffset: ring === 'around' ? 3 : -focusRing } : null,
          gives && state.pressed && !still ? { transform: [{ scale: movement.pressScale }] } : null,
        ];
      }}
    >
      {(s) => (typeof children === 'function' ? children(read(s)) : children)}
    </Pressable>
  );
}
