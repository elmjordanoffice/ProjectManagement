import { useEffect, useMemo, useRef, type ComponentRef, type ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { domProps, isWeb, web } from '../ui/web';
import { Across, PageArea, usePageWidth, type Page } from './Page';
import { Fade } from './Fade';
import { useGround } from './Ground';
import { VERY_LARGE } from './frame/fold';
import { useScroller } from './frame/FrameTop';
import { useOwnHead } from './frame/room';
import { slides } from './frame/useAside';
import { useKeysRoom } from './frame/useKeysRoom';
import { useLook } from './look';
import { PageGround } from './PageGround';
import { useTiled } from './tiles/look';
import { ToolTile } from './tiles/Tile';

export interface AloneProps {
  /** Its own line in the place of the bars (`AloneHead`). It goes with the page. */
  head: ReactNode;
  children: ReactNode;
  /** Beside the words where the page is wide: what they make, as a tile of its own. Where it isn't, the page says it itself (`usePage().wide`). */
  beside?: ReactNode;
  /** How wide that is. */
  room?: number;
  /** Which part of itself it shows. Another begins at its top. */
  step?: string;
  /** Its action, which stays in sight under whatever scrolls. It follows the words where the letters are very large, and while a phone's keys are up. */
  foot?: ReactNode;
}

const ROOM = 368;
/** Between the words' tile and what is written on it. */
const PAD = 32;
/** The words fade out before the foot, so no line is cut through. */
const FADE = 28;

/** A page with none of the bars round it: starting a project, signing in, an invitation. One thing is done on it, on one tile, and its one action stands at the tile's foot. */
export function Alone(props: AloneProps) {
  return (
    <PageGround>
      <OnGround {...props} />
    </PageGround>
  );
}

function OnGround({ head, children, beside, room = ROOM, step, foot }: AloneProps) {
  const { dir, layout, scale } = useLook();
  const { space } = useTiled();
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
  const width = phone ? page.width : page.width - PAD * 2 - (two ? room + space.gap : 0);
  const own = useMemo<Page>(() => ({ ...page, width }), [page, width]);
  const round = { borderTopStartRadius: space.radius, borderTopEndRadius: space.radius };
  const fade = (
    <View pointerEvents="none" style={{ position: 'absolute', bottom: '100%', start: 0, end: 0 }}>
      <Fade height={FADE} over={FADE} />
    </View>
  );
  const words = (
    <PageArea page={own}>
      {children}
      {foot && !(held && phone) ? (
        // On a wide page the tile's foot stays at the window's until the whole tile is in sight.
        <Foot held={held && isWeb}>
          {held && isWeb ? fade : null}
          {foot}
        </Foot>
      ) : null}
    </PageArea>
  );
  return (
    <PageArea page={page}>
      <KeyboardAvoidingView behavior={isWeb ? undefined : 'padding'} {...(framed ? null : domProps({ role: 'main', id: 'main' }))} style={{ flex: 1, minHeight: 0, direction: dir, paddingTop: inset }}>
        <ScrollView ref={scroller} keyboardShouldPersistTaps="handled" style={[{ flex: 1 }, web({ scrollPaddingTop: 16, scrollPaddingBottom: held && !phone ? 44 + PAD * 2 + FADE : FADE + 8 })]} contentContainerStyle={{ flexGrow: 1 }}>
          {head}
          {phone ? (
            // A phone's tile is a sheet as wide as its window, and its action stands on the same sheet.
            <ToolTile width={width} pad={space.pad} style={[round, { flexGrow: 1, paddingTop: 20, paddingBottom: held ? FADE : 40 + bottom }]}>
              <View onLayout={measure} {...slides}>
                {words}
              </View>
            </ToolTile>
          ) : (
            <Across onLayout={measure}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.gap, paddingTop: 4, paddingBottom: 28 + bottom }}>
                <ToolTile width={width} pad={PAD} style={{ flex: 1, minWidth: 0, borderRadius: space.radius, paddingVertical: PAD }}>
                  {words}
                </ToolTile>
                {two ? <View style={[{ width: room }, web({ position: 'sticky', top: 24 })]}>{beside}</View> : null}
              </View>
            </Across>
          )}
        </ScrollView>
        {held && phone ? (
          <ToolTile width={width} pad={space.pad} style={{ boxShadow: undefined, paddingTop: 4, paddingBottom: 20 + bottom }}>
            {fade}
            {foot}
          </ToolTile>
        ) : null}
      </KeyboardAvoidingView>
    </PageArea>
  );
}

function Foot({ held, children }: { held: boolean; children: ReactNode }) {
  const ground = useGround();
  const { space } = useTiled();
  // It is as wide as its tile, for the shadows of what passes behind it, and ends in the tile's own corners.
  const over = { zIndex: 4, marginTop: PAD - 8, marginBottom: -PAD, marginHorizontal: -PAD, paddingTop: 8, paddingBottom: PAD, paddingHorizontal: PAD, borderBottomStartRadius: space.radius, borderBottomEndRadius: space.radius, backgroundColor: ground };
  return <View style={held ? [over, web({ position: 'sticky', bottom: 0 })] : { marginTop: PAD }}>{children}</View>;
}

/** Its line: what closes it or whose it is, where it stands, and what it keeps. On a phone the last two are the page's own to put in the middle. */
export function AloneHead({ start, middle, end }: { start?: ReactNode; middle?: ReactNode; end?: ReactNode }) {
  const { columns, dir, layout } = useLook();
  const phone = layout === 'phone';
  return (
    <View {...slides} style={{ direction: dir, flexDirection: 'row', alignItems: 'center', gap: phone ? 8 : 16, minHeight: phone ? 56 : 68, paddingVertical: phone ? 6 : 12, paddingStart: columns.start, paddingEnd: columns.end }}>
      {phone ? start : <View style={{ flex: 1, alignItems: 'flex-start' }}>{start}</View>}
      {phone ? <View style={{ flex: 1, minWidth: 0 }}>{middle}</View> : middle}
      {phone ? end : <View style={{ flex: 1, alignItems: 'flex-end' }}>{end}</View>}
    </View>
  );
}
