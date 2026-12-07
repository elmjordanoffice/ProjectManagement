import { useRef, useState, type ReactNode } from 'react';
import { radius } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Press, Tooltip, type PressRef } from '../ui';

type KeyEvent = { nativeEvent: { key: string }; preventDefault?: () => void };

/**
 * A visual is one stop for the keyboard (docs/design-system.md section 14.5): only one of its marks
 * is in the tab order, arrow keys move between marks in reading order, and Enter opens one.
 */
export function useRoving(count: number) {
  const t = useTheme();
  const refs = useRef<(PressRef | null)[]>([]);
  const [active, setActive] = useState(0);
  const current = Math.min(active, Math.max(0, count - 1));
  const focusAt = (i: number) => {
    const at = Math.min(Math.max(i, 0), count - 1);
    setActive(at);
    refs.current[at]?.focus();
  };
  return (i: number) => ({
    ref: (el: PressRef | null) => {
      refs.current[i] = el;
    },
    tabIndex: (i === current ? 0 : -1) as 0 | -1,
    onFocus: () => setActive(i),
    onKeyDown: (e: KeyEvent) => {
      const k = e.nativeEvent.key;
      const forward = t.isRTL ? 'ArrowLeft' : 'ArrowRight';
      const backward = t.isRTL ? 'ArrowRight' : 'ArrowLeft';
      const to = k === forward || k === 'ArrowDown' ? i + 1 : k === backward || k === 'ArrowUp' ? i - 1 : k === 'Home' ? 0 : k === 'End' ? count - 1 : null;
      if (to === null) return;
      e.preventDefault?.();
      focusAt(to);
    },
  });
}

export interface MarkTarget {
  key: string;
  /** What the mark is and its value, read out and shown on hover. */
  label: string;
  /** The drawn mark, in the visual's physical coordinates. */
  x: number;
  y: number;
  width: number;
  height: number;
  onPress: () => void;
  /** For a mark that chooses what the page shows beneath the visual: whether it is the one chosen. */
  pressed?: boolean;
}

/**
 * Tap areas over a visual's marks, in reading order. On touch each is at least 44 by 44, larger
 * than its mark where needed; with a pointer, hovering shows the mark's value. The focus ring is
 * drawn around the mark's area.
 */
export function MarkTargets({ marks }: { marks: readonly MarkTarget[] }) {
  const t = useTheme();
  const roving = useRoving(marks.length);
  const min = t.touch ? 44 : 24;
  return marks.map((mark, i) => {
    const width = Math.max(min, mark.width);
    const height = Math.max(min, mark.height);
    return (
      <Press
        key={mark.key}
        {...roving(i)}
        role="button"
        aria-label={mark.label}
        aria-pressed={mark.pressed}
        onPress={mark.onPress}
        style={({ hovered }) => ({
          position: 'absolute',
          start: mark.x - (width - mark.width) / 2,
          top: mark.y - (height - mark.height) / 2,
          width,
          height,
          borderRadius: radius.xs,
          backgroundColor: hovered ? t.c.glassHover : 'transparent',
        })}
      >
        {({ hovered, focusVisible }): ReactNode => <Tooltip label={mark.label} show={hovered || focusVisible} />}
      </Press>
    );
  });
}
