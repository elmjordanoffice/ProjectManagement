import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import { Modal, Pressable, View, useWindowDimensions } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import type { PressRef } from './Press';
import { Material } from './Surface';
import { domProps, isWeb } from './web';

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const MENU_ITEMS = '[role="menuitem"],[role="menuitemradio"],[role="menuitemcheckbox"]';

/**
 * In a menu, the arrow keys, Home and End move between its items, as a screen reader tells the
 * person they will (the WAI-ARIA menu pattern), and typing a letter moves to the next item that
 * starts with it. Other keys, and keys pressed outside a menu item (on a segmented control, say),
 * are left alone.
 */
const menuKeys = isWeb
  ? {
      onKeyDown: (e: { key: string; currentTarget: unknown; preventDefault: () => void }) => {
        const items = Array.from((e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>(MENU_ITEMS));
        const at = items.indexOf(document.activeElement as HTMLElement);
        if (at < 0) return;
        const last = items.length - 1;
        const moves: Record<string, number> = { ArrowDown: at === last ? 0 : at + 1, ArrowUp: at === 0 ? last : at - 1, Home: 0, End: last };
        let next = moves[e.key];
        if (next === undefined && e.key.length === 1 && e.key.trim()) {
          const letter = e.key.toLocaleLowerCase();
          const after = [...items.slice(at + 1), ...items.slice(0, at)];
          const found = after.find((item) => (item.getAttribute('aria-label') ?? item.textContent ?? '').trim().toLocaleLowerCase().startsWith(letter));
          next = found ? items.indexOf(found) : undefined;
        }
        if (next === undefined) return;
        e.preventDefault();
        items[next]?.focus();
      },
    }
  : {};

/**
 * A panel anchored to the control that opened it, on the glass material. It opens below the control
 * when there is room and above it otherwise, aligned to the control's start edge. Focus is trapped
 * inside, Escape closes it and focus returns to the control.
 */
export function Popover({
  open,
  onClose,
  anchor,
  label,
  width = 280,
  children,
}: {
  open: boolean;
  onClose: () => void;
  anchor: RefObject<PressRef | null>;
  label: string;
  width?: number;
  children: ReactNode;
}) {
  const t = useTheme();
  const win = useWindowDimensions();
  const [rect, setRect] = useState<Rect | null>(null);
  useEffect(() => {
    if (!open) return;
    anchor.current?.measureInWindow((x, y, w, h) => setRect({ x, y, width: w, height: h }));
  }, [open, anchor, win.width, win.height]);
  if (!open || !rect) return null;

  const below = rect.y + rect.height + 320 < win.height || rect.y < win.height / 2;
  const fromStart = t.isRTL ? win.width - rect.x - rect.width : rect.x;
  const start = Math.max(space[2], Math.min(fromStart, win.width - width - space[2]));
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} {...domProps({ 'aria-label': label })}>
      <Pressable aria-hidden tabIndex={-1} focusable={false} onPress={onClose} style={{ position: 'absolute', inset: 0 }} />
      <View
        {...(menuKeys as object)}
        style={{
          position: 'absolute',
          start,
          width: Math.min(width, win.width - space[4]),
          ...(below ? { top: rect.y + rect.height + space[1] } : { bottom: win.height - rect.y + space[1] }),
        }}
      >
        <Material level={2} borderRadius={radius.m} style={{ padding: 6 }}>
          {children}
        </Material>
      </View>
    </Modal>
  );
}
