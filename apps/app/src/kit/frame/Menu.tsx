import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Modal, ScrollView, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { corner, corners } from '@almodeer/tokens';
import { Icon, type IconComponent } from '../../ui/Icon';
import { CheckIcon } from '../../ui/icons';
import { firstStop, menuKey, type MenuKeyEvent } from '../../ui/menuKeys';
import { domProps, isWeb, web } from '../../ui/web';
import { Ground } from '../Ground';
import type { Press } from '../hand';
import { useLook } from '../look';
import { Target, type TargetNode } from '../Target';
import { Words } from '../Words';
import { Grown } from './Grown';
import { useOpener } from './openers';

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
 */
export function Menu({ of, label, width, onClose, children }: { of: 'projects' | 'account'; label: string; width: number; onClose: () => void; children: ReactNode }) {
  const { c, float, rtl, dir, frame, layout, window, touch } = useLook();
  const insets = useSafeAreaInsets();
  const opener = useOpener(of);
  const [button, setButton] = useState<Box | null>(null);
  const surface = useRef<TargetNode>(null);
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
    (e: MenuKeyEvent) => {
      if (e.key === 'Escape') onClose();
      // Tab leaves a menu: from its button, which has the keyboard again.
      else if (e.key === 'Tab') {
        (opener?.current as unknown as HTMLElement | null)?.focus();
        onClose();
      } else menuKey(e);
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
    <Modal visible transparent animationType="none" onRequestClose={onClose} {...domProps({ 'aria-label': label })}>
      <View style={{ flex: 1, direction: dir }}>
        {/* A press anywhere else closes it. It is not a control, so nothing puts the keyboard on it. */}
        <View aria-hidden onStartShouldSetResponder={() => true} onResponderRelease={onClose} style={{ position: 'absolute', inset: 0 }} />
        <Grown ref={surface} how="menu" from={`${side} ${of === 'projects' || phone ? 'top' : 'bottom'}`} style={{ position: 'absolute', width: most, ...place }} {...((isWeb ? { onKeyDown: leave } : {}) as object)}>
          <Ground of="raised" role="menu" aria-label={label} style={{ maxHeight: height, borderRadius: corners.card, ...corner, boxShadow: `0px 0px 0px 1px ${c.glassEdge}, ${float}`, overflow: 'hidden' }}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 8 }} style={web({ overscrollBehavior: 'contain' })}>
              {children}
            </ScrollView>
          </Ground>
        </Grown>
      </View>
    </Modal>
  );
}

/** A line between the parts of a menu. */
export function MenuRule() {
  const { c } = useLook();
  return <View role="separator" style={{ height: 1, marginVertical: 6, marginHorizontal: 12, backgroundColor: c.hair }} />;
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

/** A row of a menu. `chosen` makes it one of several, with a tick on the one that holds. */
export function MenuRow({ to, words, icon, directional, end, chosen, record, said, language }: {
  to: Press;
  words: string;
  icon?: IconComponent;
  /** The icon points along the line, so it turns over in Arabic. */
  directional?: boolean;
  /** At its end: how many there are. */
  end?: string;
  chosen?: boolean;
  /** Its words are a name somebody typed. */
  record?: boolean;
  said?: string;
  /** The words are in this language, whatever the reader's. */
  language?: 'en' | 'ar';
}) {
  const { c } = useLook();
  return (
    <Target
      to={to}
      ring="inside"
      role="menuitem"
      aria-label={said}
      aria-checked={chosen}
      {...domProps({ lang: language, role: chosen === undefined ? undefined : 'menuitemradio' })}
      style={({ hovered }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 8, paddingHorizontal: 12, borderRadius: corners.field, backgroundColor: hovered ? c.hover : undefined })}
    >
      {icon ? <Icon icon={icon} directional={directional} color={c.ink} /> : null}
      <View style={{ flex: 1 }}>
        <Words record={record || !!language} tight weight={chosen ? '600' : '500'}>
          {words}
        </Words>
      </View>
      {end ? (
        <Words as="small" weight="400" tone="mute">
          {end}
        </Words>
      ) : null}
      {chosen ? <Icon icon={CheckIcon} weight="bold" size={14} color={c.ink} /> : null}
    </Target>
  );
}

/** A way that also closes the menu it stands in. */
export function closing(way: Press, onClose: () => void): Press {
  const press = () => {
    onClose();
    way.onPress?.();
  };
  return way.href === undefined ? { onPress: press } : { href: way.href, onPress: press };
}
