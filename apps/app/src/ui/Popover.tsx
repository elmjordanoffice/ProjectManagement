import { useEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Modal, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, space } from '@almodeer/tokens';
import { firstStop, menuKey, type MenuKeyEvent } from '../kit/parts/keys';
import { useWayBack } from '../kit/parts/wayBack';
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
  useWayBack(open && t.layout === 'phone', onClose);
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
        {...((isWeb ? { onKeyDown: (e: MenuKeyEvent & { currentTarget: HTMLElement }) => (e.key === 'Escape' ? onClose() : menuKey(e, e.currentTarget)) } : {}) as object)}
        style={{ position: 'absolute', ...place }}
      >
        <Material level={sheet ? 3 : 2} borderRadius={sheet ? radius.l : radius.m} style={{ padding: sheet ? space[2] : 6 }}>
          {children}
        </Material>
      </View>
    </Modal>
  );
}
