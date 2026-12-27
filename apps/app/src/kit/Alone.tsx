import { useEffect, useMemo, useRef, type ComponentRef, type ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { domProps, isWeb, web } from '../ui/web';
import { Across, PageArea, usePageWidth, type Page } from './Brief';
import { VERY_LARGE } from './frame/fold';
import { useScroller } from './frame/FrameTop';
import { useOwnHead } from './frame/room';
import { slides } from './frame/useAside';
import { useKeysRoom } from './frame/useKeysRoom';
import { useLook } from './look';

export interface AloneProps {
  /** Its own line in the place of the bars (`AloneHead`). It goes with the page. */
  head: ReactNode;
  children: ReactNode;
  /** Beside the words where the page is wide: what they make. Where it isn't, the page says it itself (`usePage().wide`). */
  beside?: ReactNode;
  /** How wide that is. */
  room?: number;
  /** Which part of itself it shows. Another begins at its top. */
  step?: string;
  /** Its action, which stays in sight under whatever scrolls. It follows the words where the letters are very large, and while a phone's keys are up. */
  foot?: ReactNode;
}

const ROOM = 368;
const GAP = 48;
/** The words fade out before the foot, so no line is cut through. */
const FADE = 28;
const FADED = `linear-gradient(#000 calc(100% - ${FADE}px), transparent)`;

/** A page with none of the bars round it: starting a project, signing in, an invitation. One thing is done on it, and its one action stands at its foot. */
export function Alone({ head, children, beside, room = ROOM, step, foot }: AloneProps) {
  const { c, dir, layout, scale } = useLook();
  const { framed, inset } = useOwnHead();
  const { bottom } = useSafeAreaInsets();
  const { page, measure } = usePageWidth();
  const at = useRef<ComponentRef<typeof ScrollView>>(null);
  const scroller = useScroller(at);
  const phone = layout === 'phone';
  const keys = useKeysRoom(phone);
  const held = !!foot && scale < VERY_LARGE && !keys.open;
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current !== step) at.current?.scrollTo({ y: 0, animated: false });
    shown.current = step;
  }, [step]);
  // Beside something, the words have what that leaves them.
  const two = !!beside && page.wide;
  const own = useMemo<Page>(() => (two ? { ...page, width: page.width - room - GAP } : page), [two, page, room]);
  const air = { paddingBottom: (phone ? 20 : 28) + bottom };
  return (
    <PageArea page={page}>
      <KeyboardAvoidingView behavior={isWeb ? undefined : 'padding'} {...(framed ? null : domProps({ role: 'main', id: 'main' }))} style={{ flex: 1, minHeight: 0, direction: dir, paddingTop: inset, backgroundColor: c.paper }}>
        <View style={[{ flex: 1, minHeight: 0, overflow: 'hidden' }, held ? web({ maskImage: FADED, WebkitMaskImage: FADED }) : null]}>
          <ScrollView ref={scroller} keyboardShouldPersistTaps="handled" style={web({ scrollPaddingTop: 16, scrollPaddingBottom: FADE + 8 })} contentContainerStyle={[{ flexGrow: 1 }, held ? { paddingBottom: FADE } : { ...air, paddingBottom: air.paddingBottom + 20 }]}>
            {head}
            <Across onLayout={measure}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: GAP, paddingTop: phone ? 8 : 24 }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <PageArea page={own}>
                    {children}
                    {foot && !held ? <View style={{ marginTop: 32 }}>{foot}</View> : null}
                  </PageArea>
                </View>
                {two ? <View style={[{ width: room }, web({ position: 'sticky', top: 24 })]}>{beside}</View> : null}
              </View>
            </Across>
          </ScrollView>
        </View>
        {held ? (
          <Across>
            <View style={[{ paddingTop: 4 }, air]}>{foot}</View>
          </Across>
        ) : null}
      </KeyboardAvoidingView>
    </PageArea>
  );
}

/** Its line: what closes it or whose it is, where it stands, and what it keeps. On a phone the last two are the page's own to put in the middle. */
export function AloneHead({ start, middle, end }: { start?: ReactNode; middle?: ReactNode; end?: ReactNode }) {
  const { columns, dir, layout } = useLook();
  const phone = layout === 'phone';
  return (
    <View {...slides} style={{ direction: dir, flexDirection: 'row', alignItems: 'center', gap: phone ? 8 : 16, minHeight: phone ? 56 : 72, paddingVertical: phone ? 6 : 12, paddingStart: columns.start, paddingEnd: columns.end }}>
      {phone ? start : <View style={{ flex: 1, alignItems: 'flex-start' }}>{start}</View>}
      {phone ? <View style={{ flex: 1, minWidth: 0 }}>{middle}</View> : middle}
      {phone ? end : <View style={{ flex: 1, alignItems: 'flex-end' }}>{end}</View>}
    </View>
  );
}
