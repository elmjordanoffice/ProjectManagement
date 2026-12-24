import { useEffect, useId, useImperativeHandle, useRef, useSyncExternalStore, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Pressable, type GestureResponderEvent, type PressableProps, type PressableStateCallbackType, type StyleProp, type View, type ViewStyle } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { corner, movement } from '@almodeer/tokens';
import { isWeb, web } from '../ui/web';
import type { Press } from './hand';
import { useLook } from './look';
import { cameFrom } from './parts/wayBack';
import { pressed } from './pressed';
import { both, useNear, ways } from './ways';

export interface TargetState {
  pressed: boolean;
  /** A pointer is over it, or what it opened is open. Nothing may be there only then. */
  hovered: boolean;
  /** The keyboard is on it. */
  focused: boolean;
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
  style?: StyleProp<ViewStyle> | ((state: TargetState) => StyleProp<ViewStyle>);
  children?: ReactNode | ((state: TargetState) => ReactNode);
  ref?: Ref<TargetNode>;
}

type Click = GestureResponderEvent & { metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean; altKey?: boolean; button?: number };

/** A click meant for the browser itself: a new tab, a new window, a download. */
const forBrowser = (e: Click) => isWeb && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (e.button ?? 0) !== 0);

/** Where in the window it was pressed. By the keyboard, that is the middle of it. */
function whereOf(e: GestureResponderEvent): { x: number; y: number } | null {
  const { pageX, pageY } = e.nativeEvent;
  if (!isWeb) return { x: pageX, y: pageY };
  const { clientX = 0, clientY = 0 } = e.nativeEvent as unknown as Partial<MouseEvent>;
  if (clientX || clientY) return { x: clientX, y: clientY };
  const box = (e.currentTarget as unknown as HTMLElement | null)?.getBoundingClientRect?.();
  return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
}

/** What React Native's own press takes Space for, on the web, is a button alone. These are pressed by it too, as every browser's own are. */
const BY_SPACE = new Set(['radio', 'checkbox', 'option', 'tab', 'menuitem', 'menuitemradio', 'menuitemcheckbox']);

/** Whatever is pressed in the new look: every button, link, row and mark is one of these, so a pointer, a finger and the keyboard find them all alike. */
export function Target({ to, off = false, lacks, ring = 'around', gives = false, style, children, role, ref, ...rest }: TargetProps) {
  const { c, focusRing, keyboard, still } = useLook();
  const router = useRouter();
  const link = to.href !== undefined;
  const node = useRef<TargetNode>(null);
  const own = useId();
  const lit = useSyncExternalStore(pressed.listen, () => pressed.lit(own), () => false);
  useImperativeHandle(ref, () => node.current as TargetNode);
  // On the web a Pressable says only its own `disabled`, and a disabled button can't be reached by the keyboard. So the
  // state is written here.
  useEffect(() => {
    if (!isWeb || !off) return;
    const element = node.current as unknown as HTMLElement | null;
    element?.setAttribute('aria-disabled', 'true');
    return () => element?.removeAttribute('aria-disabled');
  }, [off, link]);
  const near = useNear(off ? undefined : to.href);
  const read = (s: PressableStateCallbackType): TargetState => {
    const on = s as PressableStateCallbackType & { hovered?: boolean; focused?: boolean };
    return { pressed: s.pressed && !off, hovered: ((on.hovered ?? false) || lit) && !off, focused: (on.focused ?? false) && keyboard };
  };
  const press = (e: GestureResponderEvent) => {
    pressed.note(own, node.current, whereOf(e));
    if (to.href === undefined) {
      if (off) lacks?.();
      else to.onPress();
      return;
    }
    if (!off && forBrowser(e)) return;
    e.preventDefault();
    if (off) return;
    to.onPress?.();
    if (to.back && cameFrom.there(to.href)) return window.history.back();
    // A place on this page is one the press has gone to already.
    const { href } = to;
    if (!href.startsWith('#')) ways.go(href, (ready) => router.navigate(href as Href, { inTransition: ready }));
  };
  const bySpace = (e: KeyboardEvent & GestureResponderEvent) => {
    const on = e.currentTarget as unknown as HTMLElement;
    if (e.key !== ' ' || (e.target as unknown) !== on || !BY_SPACE.has(on.getAttribute('role') ?? '')) return;
    // Or the page would scroll.
    e.preventDefault();
    if (!e.repeat) press(e);
  };
  return (
    <Pressable
      ref={node}
      role={role ?? (link ? 'link' : 'button')}
      aria-disabled={off || undefined}
      {...(link ? ({ href: to.href } as object) : null)}
      {...both(near, rest)}
      {...((isWeb ? { onKeyDown: bySpace } : {}) as object)}
      onPress={press}
      style={(s) => {
        const state = read(s);
        return [
          web({
            cursor: off ? 'default' : 'pointer',
            outlineStyle: 'none',
            transitionProperty: 'background-color, color, box-shadow, opacity, transform',
            transitionDuration: still ? '0ms' : `${movement.quick}ms, ${movement.quick}ms, ${movement.quick}ms, ${movement.quick}ms, ${movement.press}ms`,
          }),
          corner,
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
