import { useContext, useEffect, useRef, type ReactNode } from 'react';
import { Modal, ScrollView, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { corner, corners } from '@almodeer/tokens';
import { Icon } from '../../ui/Icon';
import { XIcon } from '../../ui/icons';
import { domProps, isWeb, web } from '../../ui/web';
import { Ground } from '../Ground';
import { useLook } from '../look';
import { Target, type TargetNode } from '../Target';
import { Words, type TextNode } from '../Words';
import { VERY_LARGE } from './fold';
import { Grown } from './Grown';
import { MovedContext } from './openers';

const EDGE = 12;
const PAD = 20;
export const PANEL_WIDTH = 420;

/**
 * A panel at the end of the window. On a desktop it stands over the page's end while the page stays bright and in use; on
 * a tablet and a phone the page is dimmed behind it, and on a phone it is a sheet from the foot. It opens on its heading,
 * never in a field, so nobody finds a keyboard over what they came to read.
 */
export function PanelSurface({ title, mark, close, onClose, foot, children }: { title: string; mark?: ReactNode; close: string; onClose: () => void; foot?: ReactNode; children: ReactNode }) {
  const { c, float, layout, rtl, dir, scale, window } = useLook();
  const insets = useSafeAreaInsets();
  const heading = useRef<TextNode>(null);
  const surface = useRef<TargetNode>(null);
  const moved = useContext(MovedContext);
  const phone = layout === 'phone';
  const over = layout !== 'desktop';
  // With much larger text the foot isn't held: it follows what is over it.
  const loose = scale >= VERY_LARGE;
  useEffect(() => {
    if (isWeb && moved.current) (heading.current as unknown as HTMLElement | null)?.focus({ preventScroll: true });
  }, [moved]);
  // Beside the page, Escape closes it while the keyboard is in it. A field keeps its keys from React, so they are heard here.
  useEffect(() => {
    if (!isWeb || over) return;
    const node = surface.current as unknown as HTMLElement | null;
    const leave = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) onClose();
    };
    node?.addEventListener('keydown', leave);
    return () => node?.removeEventListener('keydown', leave);
  }, [over, onClose]);
  const place: ViewStyle = phone
    ? { start: 0, end: 0, bottom: 0, height: window.height * 0.78, borderTopStartRadius: corners.sheet, borderTopEndRadius: corners.sheet }
    : { top: EDGE, bottom: EDGE, end: EDGE, width: layout === 'tablet' ? 460 : PANEL_WIDTH, maxWidth: window.width - EDGE * 2, borderRadius: corners.card };
  const panel = (
    <Grown
      ref={surface}
      how={phone ? 'foot' : 'button'}
      from={rtl ? 'right bottom' : 'left bottom'}
      style={{ position: 'absolute', zIndex: 30, ...place, ...corner, boxShadow: `0px 0px 0px 1px ${c.glassEdge}, ${float}` }}
    >
      <Ground
        of="raised"
        role={over ? undefined : 'complementary'}
        aria-label={over ? undefined : title}
        style={{ flex: 1, padding: PAD, paddingTop: phone ? PAD + 4 : PAD, paddingBottom: PAD + (phone ? insets.bottom : 0), gap: 14, overflow: 'hidden', borderRadius: phone ? 0 : corners.card, borderTopStartRadius: phone ? corners.sheet : corners.card, borderTopEndRadius: phone ? corners.sheet : corners.card, ...corner }}
      >
        {phone ? (
          <View aria-hidden style={{ position: 'absolute', top: 8, start: 0, end: 0, alignItems: 'center' }}>
            <View style={{ width: 36, height: 5, borderRadius: 3, backgroundColor: c.control }} />
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {mark}
          <View style={{ flex: 1 }}>
            <Words ref={heading} as="name" heading={2} landing>
              {title}
            </Words>
          </View>
          <Target to={{ onPress: onClose }} aria-label={close} style={({ hovered }) => ({ width: 44, height: 44, margin: -8, alignItems: 'center', justifyContent: 'center', borderRadius: corners.field, backgroundColor: hovered ? c.hover : undefined })}>
            <Icon icon={XIcon} weight="bold" size={18} color={c.ink} />
          </Target>
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={[{ flex: 1, marginHorizontal: -PAD }, web({ overscrollBehavior: 'contain', maskImage: loose ? undefined : 'linear-gradient(#000 calc(100% - 28px), transparent)' })]}
          contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: loose ? 0 : 28 }}
        >
          {children}
          {loose ? <View style={{ marginTop: 26 }}>{foot}</View> : null}
        </ScrollView>
        {loose ? null : foot}
      </Ground>
    </Grown>
  );
  if (!over) return panel;
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} {...domProps({ 'aria-label': title })}>
      <View style={{ flex: 1, direction: dir }}>
        <View aria-hidden onStartShouldSetResponder={() => true} onResponderRelease={onClose} style={{ position: 'absolute', inset: 0, backgroundColor: c.scrim }} />
        {panel}
      </View>
    </Modal>
  );
}
