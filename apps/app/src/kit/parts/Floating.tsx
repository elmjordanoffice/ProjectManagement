import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { ScrollView, View, type ViewStyle } from 'react-native';
import { corners } from '@almodeer/tokens';
import { domProps, isWeb, web } from '../../ui/web';
import { onItsWay } from '../frame/useAside';
import { Glass } from '../frame/Glass';
import { Grown } from '../frame/Grown';
import { useLook } from '../look';
import type { TargetNode } from '../Target';
import { Layer } from './Layer';
import { placeBeside, type Box } from './place';

/** The control that something opened from, so it can stand beside it. */
export type Anchor = RefObject<TargetNode | null>;

const names = new WeakMap<Anchor, string>();
let named = 0;
function placeOf(anchor: Anchor): string {
  const name = names.get(anchor) ?? `beside-${++named}`;
  names.set(anchor, name);
  return name;
}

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
  /** It is left for somewhere else, by a press or by Tab, where that isn't the same as closing it with Escape. */
  onLeave?: (by: 'press' | 'on' | 'back') => void;
  children: ReactNode;
}

/**
 * What a button opens beside itself. It grows from there in 250 ms, stays inside the window, follows its button when
 * the page scrolls, and closes on Escape, on a press elsewhere and when the keyboard leaves it.
 */
export function Floating({ anchor, onClose, role, label, width, pad, onOpen, onKeyDown, onLeave = onClose, children }: FloatingProps) {
  const { dir, rtl, window } = useLook();
  // Pressed again while it is still leaving, it turns round.
  const own = placeOf(anchor);
  const [box, setBox] = useState<Box | null>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const node = useRef<TargetNode>(null);
  const within = () => node.current as unknown as HTMLElement | null;
  const leaving = useRef(onLeave);
  useEffect(() => {
    leaving.current = onLeave;
  });

  const look = useCallback(() => {
    anchor.current?.measureInWindow((at, y, w, h) => {
      const x = at + onItsWay(anchor.current as unknown as Element | null);
      setBox((was) => (was && was.x === x && was.y === y && was.width === w && was.height === h ? was : { x, y, width: w, height: h }));
    });
  }, [anchor]);
  useEffect(() => {
    look();
    if (!isWeb) return;
    const outside = (e: PointerEvent) => {
      const at = e.target as Node;
      const button = anchor.current as unknown as HTMLElement | null;
      if (!within()?.contains(at) && !button?.contains(at)) leaving.current('press');
    };
    // Pressed before the keyboard has come into it, Escape still takes it away.
    const early = (e: KeyboardEvent) => {
      const button = anchor.current as unknown as HTMLElement | null;
      if (e.key !== 'Escape' || !button?.contains(document.activeElement)) return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', early, true);
    document.addEventListener('scroll', look, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', early, true);
      document.removeEventListener('scroll', look, true);
    };
  }, [anchor, look, onClose, window.width, window.height]);

  const place = box && size ? placeBeside(box, size, window, rtl) : null;
  const shown = place !== null;
  const over = place !== null && box !== null && place.top < box.y;
  const opened = useRef(onOpen);
  useEffect(() => {
    if (shown && isWeb && within()) opened.current(within()!);
  }, [shown]);

  const keys = (e: KeyPress) => {
    const at = within();
    if (at && e.key !== 'Tab') onKeyDown?.(e, at);
  };
  // Heard on its way in: a field in it keeps its keys to itself.
  const tab = (e: KeyPress) => {
    const at = within();
    if (!at || e.key !== 'Tab') return;
    const stops = Array.from(at.querySelectorAll<HTMLElement>(REACHED));
    const last = e.shiftKey ? stops[0] : stops.at(-1);
    // Past its end is back where it came from, not the end of the document.
    if (role === 'menu' || !last || document.activeElement === last || (e.shiftKey && document.activeElement === at)) {
      e.preventDefault();
      onLeave(e.shiftKey ? 'back' : 'on');
    }
  };

  const most = Math.min(width.max, window.width - 40);
  return (
    <Layer modal={false} onClose={onClose}>
      <View pointerEvents="box-none" style={[{ position: 'absolute', inset: 0, zIndex: 50, direction: dir }, web({ position: 'fixed' })]}>
        {isWeb ? null : <View accessible={false} onStartShouldSetResponder={() => true} onResponderRelease={onClose} style={{ position: 'absolute', inset: 0 }} />}
        <Grown
          how="menu"
          place={own}
          ready={shown}
          corner={`${rtl ? '100%' : '0%'} ${over ? '100%' : '0%'}`}
          // While it is only being measured it is nowhere yet: nobody sees it, and no press may land on it.
          style={{ position: 'absolute', start: place?.start ?? 0, top: place?.top ?? 0, opacity: shown ? 1 : 0, ...(shown ? null : web({ visibility: 'hidden' })) }}
        >
          <Glass
            kind="panel"
            radius={corners.card}
            onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
            style={{ minWidth: width.min, maxWidth: most, width: width.min ? undefined : most }}
          >
            <View ref={node} role={role} aria-label={label} {...domProps({ tabIndex: -1 })} {...(isWeb ? ({ onKeyDown: keys, onKeyDownCapture: tab } as object) : null)} style={web({ outlineStyle: 'none' })}>
              <ScrollView style={{ maxHeight: place?.most }} contentContainerStyle={pad}>
                {children}
              </ScrollView>
            </View>
          </Glass>
        </Grown>
      </View>
    </Layer>
  );
}
