import { forwardRef, useId, type ComponentRef, type ReactNode } from 'react';
import {
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type PressableStateCallbackType,
  type StyleProp,
  View,
  type ViewStyle,
} from 'react-native';
import { corner, motion } from '@almodeer/tokens';
import { bySpace } from '../kit/bySpace';
import { useFocusMark } from '../kit/focusMark';
import { pressed } from '../kit/pressed';
import { useNow } from '../kit/useNow';
import { countedAs, whenOf, whereOf } from '../kit/where';
import { useTheme } from '../theme/ThemeProvider';
import { isWeb, web } from './web';

export interface PressState {
  pressed: boolean;
  hovered: boolean;
  focused: boolean;
  /** Focus arrived from the keyboard, so the focus ring shows. */
  focusVisible: boolean;
}

export interface PressProps extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle> | ((state: PressState) => StyleProp<ViewStyle>);
  children?: ReactNode | ((state: PressState) => ReactNode);
  /** Where the focus ring sits: outside the control (default) or inside it (rows in a list). */
  ring?: 'outer' | 'inner';
  /** Scale down a touch when pressed (buttons). Off for rows and large areas. */
  pressScale?: boolean;
  /** On the web, render as a link to this address (rows that navigate). */
  href?: string;
}

export type PressRef = ComponentRef<typeof View>;

/**
 * The one pressable every control is built on: hover, press and keyboard focus are drawn here, so
 * every control behaves the same way.
 */
export const Press = forwardRef<PressRef, PressProps>(function Press(
  { style, children, ring = 'outer', pressScale = false, disabled, href, onPress, ...rest },
  ref,
) {
  const t = useTheme();
  const own = useId();
  const mark = useFocusMark(rest);
  const read = (s: PressableStateCallbackType): PressState => {
    const ws = s as PressableStateCallbackType & { hovered?: boolean; focused?: boolean };
    const focused = ws.focused ?? false;
    return { pressed: s.pressed, hovered: ws.hovered ?? false, focused, focusVisible: (focused && t.keyboard) || mark.on };
  };
  const { onKeyDown } = rest as { onKeyDown?: (e: KeyboardEvent & GestureResponderEvent) => void };
  const does = useNow((e: GestureResponderEvent) => {
    if (pressed.twice(own, whenOf(e), rest, countedAs(e))) return e.preventDefault();
    pressed.note(own, null, whereOf(e), rest);
    onPress?.(e);
  });
  const press = onPress && does;
  return (
    <Pressable
      ref={ref}
      disabled={disabled}
      aria-disabled={disabled || undefined}
      {...(href ? ({ href } as object) : {})}
      {...rest}
      {...mark.heard}
      {...((isWeb && press && !disabled ? { onKeyDown: (e: KeyboardEvent & GestureResponderEvent) => (onKeyDown?.(e), bySpace(press)(e)) } : {}) as object)}
      onPress={press}
      style={(s) => {
        const state = read(s);
        const given = typeof style === 'function' ? style(state) : style;
        return [
          web({
            cursor: disabled ? 'default' : 'pointer',
            outlineStyle: 'none',
            transitionProperty: 'background-color, color, transform, box-shadow, opacity',
            transitionDuration: `${t.prefs.reduceMotion ? 0 : motion.quick.duration}ms`,
            transitionTimingFunction: 'ease-out',
            userSelect: 'none',
          }),
          // Every control is built on this, so each one's rounded corners are continuous where the platform draws them.
          corner,
          given,
          state.focusVisible
            ? ring === 'outer'
              ? { outlineStyle: 'solid', outlineWidth: 2, outlineColor: t.c.link, outlineOffset: 2 }
              : { outlineStyle: 'solid', outlineWidth: 2, outlineColor: t.c.link, outlineOffset: -2 }
            : null,
          pressScale && state.pressed && !t.prefs.reduceMotion ? { transform: [{ scale: motion.pressScale }] } : null,
          disabled ? { opacity: 0.4 } : null,
        ];
      }}
    >
      {(s) => (typeof children === 'function' ? children(read(s)) : children)}
    </Pressable>
  );
});
