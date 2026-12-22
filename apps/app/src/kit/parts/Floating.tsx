import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { ScrollView, View, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { corners } from '@almodeer/tokens';
import { domProps, isWeb, web } from '../../ui/web';
import { Ground } from '../Ground';
import { useLook } from '../look';
import type { TargetNode } from '../Target';
import { Layer } from './Layer';
import { useComing } from './motion';
import { placeBeside, type Box } from './place';

/** The control that something opened from, so it can stand beside it. */
export type Anchor = RefObject<TargetNode | null>;

const REACHED = 'a[href], button, input, textarea, select, [tabindex]:not([tabindex="-1"])';

export interface KeyPress {
  key: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  preventDefault: () => void;
}

const AnchorContext = createContext<Anchor | null>(null);
export const AnchorProvider = AnchorContext.Provider;
export function useAnchor(): Anchor {
  const anchor = useContext(AnchorContext);
  if (!anchor) throw new Error('Nothing it could stand beside');
  return anchor;
}

export interface FloatingProps {
  anchor: Anchor;
  onClose: () => void;
  role: 'menu' | 'dialog';
  label: string;
  width: { min?: number; max: number };
  pad: ViewStyle;
  /** Puts the keyboard in it, once it is there. */
  onOpen: (within: HTMLElement) => void;
  onKeyDown?: (e: KeyPress, within: HTMLElement) => void;
  children: ReactNode;
}

/**
 * What a button opens beside itself. It grows from there in 250 ms, stays inside the window, follows its button when
 * the page scrolls, and closes on Escape, on a press elsewhere and when the keyboard leaves it.
 */
export function Floating({ anchor, onClose, role, label, width, pad, onOpen, onKeyDown, children }: FloatingProps) {
  const { c, dir, rtl, float, window } = useLook();
  const [box, setBox] = useState<Box | null>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const node = useRef<TargetNode>(null);
  const within = () => node.current as unknown as HTMLElement | null;
  const coming = useComing({ opacity: 0, transform: [{ scale: 0.96 }] });

  const look = useCallback(() => {
    anchor.current?.measureInWindow((x, y, w, h) => setBox((was) => (was && was.x === x && was.y === y && was.width === w && was.height === h ? was : { x, y, width: w, height: h })));
  }, [anchor]);
  useEffect(() => {
    look();
    if (!isWeb) return;
    const outside = (e: PointerEvent) => {
      const at = e.target as Node;
      const button = anchor.current as unknown as HTMLElement | null;
      if (!within()?.contains(at) && !button?.contains(at)) onClose();
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('scroll', look, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('scroll', look, true);
    };
  }, [anchor, look, onClose, window.width, window.height]);

  const place = box && size ? placeBeside(box, size, window, rtl) : null;
  const shown = place !== null;
  const opened = useRef(onOpen);
  useEffect(() => {
    if (shown && isWeb && within()) opened.current(within()!);
  }, [shown]);

  const keys = (e: KeyPress) => {
    const at = within();
    if (!at) return;
    if (e.key === 'Tab') {
      const stops = Array.from(at.querySelectorAll<HTMLElement>(REACHED));
      const last = e.shiftKey ? stops[0] : stops.at(-1);
      // Past its end is back where it came from, not the end of the document.
      if (role === 'menu' || !last || document.activeElement === last || (e.shiftKey && document.activeElement === at)) {
        e.preventDefault();
        onClose();
      }
      return;
    }
    onKeyDown?.(e, at);
  };

  const most = Math.min(width.max, window.width - 40);
  return (
    <Layer modal={false} onClose={onClose}>
      <View pointerEvents="box-none" style={[{ position: 'absolute', inset: 0, zIndex: 50, direction: dir }, web({ position: 'fixed' })]}>
        {isWeb ? null : <View accessible={false} onStartShouldSetResponder={() => true} onResponderRelease={onClose} style={{ position: 'absolute', inset: 0 }} />}
        <Animated.View style={[{ position: 'absolute', start: place?.start ?? 0, top: place?.top ?? 0, opacity: shown ? 1 : 0, borderRadius: corners.card }, shown ? coming : null]}>
          <Ground
            of="raised"
            onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
            style={{ minWidth: width.min, maxWidth: most, width: width.min ? undefined : most, borderRadius: corners.card, boxShadow: `0px 0px 0px 1px ${c.glassEdge}, ${float}` }}
          >
            <View ref={node} role={role} aria-label={label} {...domProps({ tabIndex: -1 })} {...(isWeb ? ({ onKeyDown: keys } as object) : null)} style={[{ borderRadius: corners.card, overflow: 'hidden' }, web({ outlineStyle: 'none' })]}>
              <ScrollView style={{ maxHeight: place?.most }} contentContainerStyle={pad}>
                {children}
              </ScrollView>
            </View>
          </Ground>
        </Animated.View>
      </View>
    </Layer>
  );
}
