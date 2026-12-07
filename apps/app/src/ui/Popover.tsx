import { useEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Modal, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
const CONTROLS = 'button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])';

/**
 * Where focus goes when a panel opens: in a menu, the item that is checked, else its first item
 * (the WAI-ARIA menu button pattern); in any other panel, its first control.
 */
function firstStop(panel: HTMLElement): HTMLElement | null {
  return (
    panel.querySelector<HTMLElement>('[role="menuitemradio"][aria-checked="true"]') ??
    panel.querySelector<HTMLElement>(MENU_ITEMS) ??
    panel.querySelector<HTMLElement>(CONTROLS)
  );
}

interface KeyEvent {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  currentTarget: unknown;
  preventDefault: () => void;
}

/**
 * In a menu, the arrow keys, Home and End move between its items, as a screen reader tells the
 * person they will (the WAI-ARIA menu pattern), and typing a letter moves to the next item that
 * starts with it. Other keys, letters typed with Ctrl, Alt or Cmd (shortcuts such as copy), and
 * keys pressed outside a menu item (on a segmented control, say) are left alone.
 */
function menuKey(e: KeyEvent): void {
  const items = Array.from((e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>(MENU_ITEMS));
  const at = items.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return;
  const last = items.length - 1;
  const moves: Record<string, number> = { ArrowDown: at === last ? 0 : at + 1, ArrowUp: at === 0 ? last : at - 1, Home: 0, End: last };
  let next = moves[e.key];
  if (next === undefined && e.key.length === 1 && e.key.trim() && !e.ctrlKey && !e.metaKey && !e.altKey) {
    const letter = e.key.toLocaleLowerCase();
    const after = [...items.slice(at + 1), ...items.slice(0, at)];
    const found = after.find((item) => (item.getAttribute('aria-label') ?? item.textContent ?? '').trim().toLocaleLowerCase().startsWith(letter));
    next = found ? items.indexOf(found) : undefined;
  }
  if (next === undefined) return;
  e.preventDefault();
  items[next]?.focus();
}

/**
 * A panel anchored to the control that opened it, on the glass material. It opens below the control
 * when there is room and above it otherwise, aligned to the control's start edge. On a phone it is
 * an action sheet instead, rising at the foot of the screen over the dimmed page, within the thumb's
 * reach, as iOS shows a button's menu and a row's actions. Opening it moves focus into it (see
 * firstStop), focus is trapped inside, Escape closes it and focus returns to the control.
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
  const insets = useSafeAreaInsets();
  const [rect, setRect] = useState<Rect | null>(null);
  const panel = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (!open) return;
    anchor.current?.measureInWindow((x, y, w, h) => setRect({ x, y, width: w, height: h }));
  }, [open, anchor, win.width, win.height]);
  // Once per opening, not again when the window resizes. The modal's own focus trap would
  // otherwise leave focus on the first thing it can focus, and only after its fade.
  const shown = open && rect !== null;
  useEffect(() => {
    if (!isWeb || !shown || !panel.current) return;
    firstStop(panel.current as unknown as HTMLElement)?.focus();
  }, [shown]);
  if (!open || !rect) return null;

  const sheet = t.layout === 'phone';
  const below = rect.y + rect.height + 320 < win.height || rect.y < win.height / 2;
  const fromStart = t.isRTL ? win.width - rect.x - rect.width : rect.x;
  const start = Math.max(space[2], Math.min(fromStart, win.width - width - space[2]));
  const place = sheet
    ? { start: space[2], end: space[2], bottom: insets.bottom + space[2], maxHeight: win.height - insets.top - space[12] }
    : { start, width: Math.min(width, win.width - space[4]), ...(below ? { top: rect.y + rect.height + space[1] } : { bottom: win.height - rect.y + space[1] }) };
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} {...domProps({ 'aria-label': label })}>
      {/* Closes the panel on a tap outside it. A plain touch target rather than a button, so
          nothing can move focus onto it: a screen reader would announce nothing there. */}
      <View
        aria-hidden
        onStartShouldSetResponder={() => true}
        onResponderRelease={onClose}
        style={{ position: 'absolute', inset: 0, backgroundColor: sheet ? t.c.scrim : 'transparent' }}
      />
      <View
        ref={panel}
        // Escape closes the panel from the moment it opens, with focus already in it. The modal's
        // own Escape handling starts only once its fade has finished.
        {...((isWeb ? { onKeyDown: (e: KeyEvent) => (e.key === 'Escape' ? onClose() : menuKey(e)) } : {}) as object)}
        style={{ position: 'absolute', ...place }}
      >
        <Material level={sheet ? 3 : 2} borderRadius={sheet ? radius.l : radius.m} style={{ padding: sheet ? space[2] : 6 }}>
          {children}
        </Material>
      </View>
    </Modal>
  );
}
