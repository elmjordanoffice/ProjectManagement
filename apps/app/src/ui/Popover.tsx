import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import { Modal, Pressable, View, useWindowDimensions } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import type { PressRef } from './Press';
import { Material } from './Surface';
import { domProps } from './web';

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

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
