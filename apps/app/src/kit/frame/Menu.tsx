import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Modal, ScrollView, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { corners } from '@almodeer/tokens';
import { domProps, isWeb, web } from '../../ui/web';
import { useLook } from '../look';
import { firstStop, MENU_ITEMS, menuKey, type MenuKeyEvent } from '../parts/keys';
import { useWayBack } from '../parts/wayBack';
import type { TargetNode } from '../Target';
import { Words } from '../Words';
import { Glass } from './Glass';
import { Grown } from './Grown';
import { useOpener } from './openers';
import { useWindowGoes } from './useWindowGoes';

/** Between a menu and the window's edge. */
const EDGE = 8;

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * A menu of the frame. The project's opens over the head it belongs to, and the person's over what stands above their
 * name; each grows from its button. The keyboard goes to what is chosen, else to the first row, and back to the button.
 * `find` is a field to find a row by its name. It stands over the rows and outside the menu itself, which holds only rows.
 */
export function Menu({ of, label, width, onClose, find, children }: { of: 'projects' | 'account'; label: string; width: number; onClose: () => void; find?: ReactNode; children: ReactNode }) {
  const { rtl, dir, frame, layout, window, touch } = useLook();
  const insets = useSafeAreaInsets();
  const opener = useOpener(of);
  const goes = useWindowGoes();
  useWayBack(layout === 'phone', onClose);
  const [button, setButton] = useState<Box | null>(null);
  const surface = useRef<TargetNode>(null);
  const rows = useRef<TargetNode>(null);
  useLayoutEffect(() => {
    if (!opener?.current) setButton({ x: rtl ? window.width - 22 : 22, y: of === 'projects' ? 22 : window.height, width: 0, height: 44 });
    else opener.current.measureInWindow((x, y, w, height) => setButton({ x, y, width: w, height }));
  }, [opener, of, rtl, window.width, window.height]);
  const shown = button !== null;
  useLayoutEffect(() => {
    if (!isWeb || !shown) return;
    const node = surface.current as unknown as HTMLElement;
    // A long menu starts with a field to find a name, so the keyboard goes there; a finger isn't given a keyboard it didn't ask for.
    const field = node.querySelector('input');
    if (field && !touch) field.focus();
    else firstStop(node)?.focus({ preventScroll: !!field });
  }, [shown, touch]);
  const leave = useCallback(
    (e: MenuKeyEvent & { currentTarget: HTMLElement }) => {
      if (e.key === 'Escape') onClose();
      // Tab leaves a menu: from its button, which has the keyboard again.
      else if (e.key === 'Tab') {
        (opener?.current as unknown as HTMLElement | null)?.focus();
        onClose();
      } else if (e.key === 'ArrowDown' && document.activeElement?.tagName === 'INPUT') {
        e.preventDefault();
        (rows.current as unknown as HTMLElement).querySelector<HTMLElement>(MENU_ITEMS)?.focus();
      } else menuKey(e, e.currentTarget);
    },
    [onClose, opener],
  );
  if (!button) return null;

  const phone = layout === 'phone';
  const railed = frame === 'railed' || frame === 'tablet';
  const start = rtl ? window.width - button.x - button.width : button.x;
  const most = Math.min(width, window.width - EDGE * 2);
  const beside = railed ? 104 : of === 'projects' ? start : start - 14;
  const up = window.height - button.y;
  const place: ViewStyle = phone
    ? { top: of === 'projects' ? insets.top + EDGE : button.y + button.height + 4, ...(of === 'projects' ? { start: EDGE } : { end: EDGE }) }
    : of === 'projects'
      ? { top: Math.max(EDGE, button.y - 8), start: beside }
      : railed
        ? { bottom: Math.max(EDGE, up - button.height), start: beside }
        : { bottom: up + 3, start: Math.max(EDGE, beside) };
  const height = window.height - EDGE * 2 - (typeof place.top === 'number' ? place.top : typeof place.bottom === 'number' ? place.bottom : 0);
  const side = (phone && of === 'account') !== rtl ? 'right' : 'left';
  return (
    <Modal visible transparent {...goes} onRequestClose={onClose} {...domProps({ 'aria-label': label })}>
      <View style={{ flex: 1, direction: dir }}>
        {/* A press anywhere else closes it. It is not a control, so nothing puts the keyboard on it. */}
        <View aria-hidden onStartShouldSetResponder={() => true} onResponderRelease={onClose} style={{ position: 'absolute', inset: 0 }} />
        <Grown
          ref={surface}
          how="menu"
          place={of}
          corner={`${side} ${of === 'projects' || phone ? 'top' : 'bottom'}`}
          style={{ position: 'absolute', width: most, ...place }}
          // A field keeps its keys to itself on the way up, so they are heard on the way down.
          {...((isWeb ? { onKeyDownCapture: leave } : {}) as object)}
        >
          <Glass kind="panel" radius={corners.card} style={{ maxHeight: height }}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 8 }} style={web({ overscrollBehavior: 'contain' })}>
              {find}
              <View ref={rows} role="menu" aria-label={label}>
                {children}
              </View>
            </ScrollView>
          </Glass>
        </Grown>
      </View>
    </Modal>
  );
}

/** What the rows under it are: "Appearance". */
export function MenuGroup({ words, children }: { words: string; children: ReactNode }) {
  return (
    <View role="group" aria-label={words}>
      <View aria-hidden style={{ paddingTop: 8, paddingHorizontal: 12, paddingBottom: 2 }}>
        <Words as="small" tone="mute">
          {words}
        </Words>
      </View>
      {children}
    </View>
  );
}
