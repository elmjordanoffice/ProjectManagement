import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bandPad, movement, WIDE } from '@almodeer/tokens';
import { Measured } from '../ui/Measured';
import { isWeb, OFF_PAPER, web } from '../ui/web';
import { BESIDE_TOOLS } from './besideTools';
import { PageArea, type Page } from './Page';
import { Fade } from './Fade';
import { slides } from './frame/useAside';
import { FrameTop, useScroller } from './frame/FrameTop';
import { BehindGlass, OverThePage } from './frame/Glass';
import { OwnTop } from './frame/OwnTop';
import { PageInFrameContext, TAB_BAR, useKeptClear } from './frame/room';
import { Stuck, STUCK } from './frame/Stuck';
import { TOP_BAR } from './frame/TopBar';
import { useLook } from './look';
import { PageGround } from './PageGround';
import { useTiled } from './tiles/look';
import { ToolTile } from './tiles/Tile';
import { useHeadRoom } from './tiles/TilePage';
import { useEdges } from './tiles/useEdges';
import { useRealWidth } from './tiles/useRealWidth';
import { Words } from './Words';

export interface WorkbenchProps {
  name: string;
  /** How many and how they stand, quieter: "28 tasks, 5 late". */
  count?: string;
  back?: ReactNode;
  /** What is to be read before the rest, after the count. A phone keeps it by the name where one control has the count's place. */
  news?: ReactNode;
  /** The ways to look at the same things. Beside the name; on a phone under it. */
  views?: ReactNode;
  /** The line's other end: the few tools, and the one action. */
  end?: ReactNode;
  /** One more line, of filters. */
  row?: ReactNode;
  /** On a phone, the one control in the place of the views and the count (`Showing`). It stays under the bar as the page scrolls. */
  one?: ReactNode;
  /** What waits for a decision, floating over the foot of the tool. On a phone's page that is `alone` (`useInFrame`) it has the tab bar's place, beside Deputy. */
  foot?: ReactNode;
  /** The page scrolls as a whole, where the tool isn't a surface with a scroll of its own. A phone's always does. */
  flow?: boolean;
  children: ReactNode;
}

/** What the line at the head takes, its name in the middle of it at the height every page's title has. */
const LINE = { phone: 48, other: 56 };
/** A name of up to this many letters stays on one line, and its tools go under it instead. */
const SHORT = 20;
/** Between the tool's tile and the window's foot. */
const FOOT = 12;

const FootContext = createContext(0);

/** What a tool with a scroll of its own leaves empty under its last row, so nothing stays behind the bar at the foot. */
export function useFootRoom(): number {
  return useContext(FootContext);
}

/** The one line over a tool: its name, what is said beside it, its views, and at the line's other end the few tools. */
export function BenchLine({
  name,
  back,
  beside,
  under,
  views,
  end,
  whole = false,
}: Pick<WorkbenchProps, 'name' | 'back' | 'views' | 'end'> & {
  beside?: ReactNode;
  /** What is said on a line of its own under the name, as wide as the page: a tablet's tools leave no room for a sentence beside it. */
  under?: ReactNode;
  /** The name keeps its one line, and what is said beside it takes a second. */
  whole?: boolean;
}) {
  const { layout, scale } = useLook();
  const phone = layout === 'phone';
  // With larger text the line's parts take lines of their own rather than push one another out of the window.
  const loose = scale >= 1.25;
  const title = (
    <Words as="lead" heading={1} landing piece={!phone && !loose && name.length <= SHORT} style={loose ? { flexShrink: 1 } : whole ? { flexShrink: 0 } : undefined}>
      {name}
    </Words>
  );
  return (
    <View style={{ minHeight: phone ? LINE.phone : LINE.other, flexDirection: 'row', flexWrap: loose || !phone ? 'wrap' : 'nowrap', alignItems: 'center', alignContent: 'center', columnGap: phone ? 10 : 16, rowGap: phone ? 10 : 6 }}>
      {phone ? (
        // With larger text the name keeps the width its longest word needs, and the tools go under it.
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: loose ? 'auto' : 0, minWidth: 0, maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {back}
          {/* What is said beside the name goes under it where the two have no room beside each other. */}
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: loose ? 'auto' : 0, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10 }}>
            {title}
            {beside}
          </View>
        </View>
      ) : (
        <>
          {back}
          <View style={[{ flexShrink: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 14 }, loose ? null : BESIDE_TOOLS]}>
            {title}
            {beside}
          </View>
        </>
      )}
      {/* Its words begin inside their own targets. */}
      {views ? <View style={{ marginStart: loose ? 9 : 25, flexShrink: loose ? 1 : 0 }}>{views}</View> : null}
      {end ? <View style={{ marginStart: phone ? 0 : 'auto', maxWidth: '100%', flexDirection: 'row', flexWrap: loose ? 'wrap' : 'nowrap', alignItems: 'center', gap: 6 }}>{end}</View> : null}
      {/* The line over it is taller than its words, so it comes up to where the line under the chosen view ends. */}
      {under ? <View style={{ width: '100%', marginTop: loose ? 0 : -5 }}>{under}</View> : null}
    </View>
  );
}

/** A page whose tool owns the window: the head every page has as one line, one line of filters, and one large tile that is the tool's. */
export function Workbench(props: WorkbenchProps) {
  return (
    <PageGround>
      <Bench {...props} />
    </PageGround>
  );
}

function Bench({ name, count, news, back, views, end, row, one, foot, flow = false, children }: WorkbenchProps) {
  const { layout, scale, still, window } = useLook();
  const { space } = useTiled();
  const { over, sides } = useHeadRoom();
  const scroller = useScroller();
  const phone = layout === 'phone';
  const alone = phone && !!one;
  const { start, end: far } = useEdges();
  const pad = space.pad;
  // A phone's tile is a sheet as wide as its window.
  const { width, ...measured } = useRealWidth(window.width - (phone ? 0 : start + far) - pad * 2);
  const page = useMemo<Page>(() => ({ width, wide: width / scale >= WIDE, pad: bandPad[layout] }), [width, scale, layout]);
  const { page: told, dock } = useContext(PageInFrameContext);
  /** The frame's two bars gave way: the page has its own name at its head, and its action at its foot. */
  const own = phone && !!told?.alone;
  const [head, setHead] = useState(TOP_BAR);
  const [act, setAct] = useState<number>(TAB_BAR.height);
  /** How much higher the bar is than one of one line: words of twice the size give it several. */
  const more = Math.max(0, act - TAB_BAR.height);
  const lowest = useSafeAreaInsets().bottom;
  const kept = useKeptClear(alone ? STUCK : 0);
  const beside = { paddingHorizontal: phone ? start + sides : sides };
  const line = (
    <View style={[beside, phone ? null : { paddingTop: Math.round(over - LINE.other * 0.2) }]}>
      <BenchLine
        name={name}
        back={back}
        beside={
          <>
            {count && !alone ? (
              <Words tone="mute" style={{ flexShrink: 1 }}>
                {count}
              </Words>
            ) : null}
            {layout === 'tablet' ? null : news}
          </>
        }
        under={layout === 'tablet' ? news : undefined}
        views={phone ? null : views}
        end={end}
        whole={!phone && !!news}
      />
    </View>
  );
  const under = (
    <View style={[beside, { paddingBottom: phone ? 10 : 12 }]}>
      {views && phone && !alone ? <View style={{ marginTop: 2 }}>{views}</View> : null}
      {row ? <View style={{ minHeight: phone ? 44 : 48, flexDirection: 'row', flexWrap: phone && scale < 1.6 ? 'nowrap' : 'wrap', alignItems: 'center', alignContent: 'center', columnGap: 16, rowGap: 8 }}>{row}</View> : null}
    </View>
  );
  const top = { borderTopStartRadius: space.radius, borderTopEndRadius: space.radius };
  const bar = (
    <>
      <Animated.View {...OFF_PAPER} pointerEvents="none" style={{ position: 'absolute', bottom: 0, start: 0, end: 0, opacity: foot ? 1 : 0, transitionProperty: 'opacity', transitionDuration: still ? movement.reducedFade : movement.standard }}>
        <Fade height={own ? Math.max(TAB_BAR.up, lowest) + act + 52 : (phone ? 208 : 132) + more} over={phone ? 56 : 44} />
      </Animated.View>
      {own ? (
        <View {...OFF_PAPER} pointerEvents="box-none" style={{ position: 'absolute', bottom: Math.max(TAB_BAR.up, lowest), start: 16, end: 16, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'flex-end', gap: 10 }}>
          {foot ? (
            // Its action is level with Deputy's button, whatever stands over it.
            <Measured role="region" aria-label={name} onSize={({ height }) => setAct(height)} style={{ flex: 1, minWidth: 0, minHeight: TAB_BAR.height, justifyContent: 'flex-end', paddingBottom: (TAB_BAR.height - 50) / 2 }}>
              {foot}
            </Measured>
          ) : null}
          {dock}
        </View>
      ) : foot ? (
        <Measured {...(isWeb ? { dataSet: { aside: '', paper: 'off' } } : null)} role="region" aria-label={name} pointerEvents="box-none" onSize={({ height }) => setAct(height)} style={{ position: 'absolute', bottom: phone ? 94 : 20, start: phone ? 16 : pad, end: phone ? 16 : pad }}>
          {foot}
        </Measured>
      ) : null}
    </>
  );

  if (phone)
    return (
      <PageArea page={page}>
        <OverThePage>
          <BehindGlass>
            <ScrollView ref={scroller} style={[{ flex: 1 }, kept, own ? web({ scrollPaddingTop: head + 16 }) : null]} contentContainerStyle={{ flexGrow: 1, paddingTop: own ? head : 8 }}>
              {own ? null : (
                <>
                  <FrameTop inset={start + sides} />
                  {line}
                </>
              )}
              {under}
              <ToolTile width={width} pad={pad} style={[top, { flexGrow: 1, paddingTop: alone ? 12 : 16, paddingBottom: foot ? 204 + more : 128 }]}>
                {alone ? <Stuck>{one}</Stuck> : null}
                <View {...measured} {...slides}>
                  {children}
                </View>
              </ToolTile>
            </ScrollView>
          </BehindGlass>
          {own ? <OwnTop name={name} state={count} end={end} height={head} onHeight={setHead} /> : null}
          <ToolTile width={width} pad={0} style={{ position: 'absolute', bottom: 0, start: 0, end: 0, backgroundColor: 'transparent', boxShadow: undefined }}>
            {bar}
          </ToolTile>
        </OverThePage>
      </PageArea>
    );
  // Where the page scrolls as a whole, what waits for a decision floats over its tile, which then goes on to the window's foot.
  if (flow)
    return (
      <PageArea page={page}>
        <ScrollView ref={scroller} style={[{ flex: 1 }, kept]} contentContainerStyle={{ flexGrow: 1, paddingStart: start, paddingEnd: far, paddingBottom: foot ? 0 : 48 }}>
          <View {...slides} style={{ flexGrow: 1 }}>
            {line}
            {under}
            <ToolTile width={width} pad={pad} style={[top, foot ? { flexGrow: 1, paddingBottom: 128 + more } : { borderRadius: space.radius, paddingBottom: pad }, { paddingTop: pad }]}>
              <View {...measured}>{children}</View>
            </ToolTile>
          </View>
        </ScrollView>
        {foot ? (
          <View pointerEvents="box-none" style={{ position: 'absolute', bottom: 0, start, end: far }}>
            <ToolTile width={width} pad={0} style={{ backgroundColor: 'transparent', boxShadow: undefined }}>
              {bar}
            </ToolTile>
          </View>
        ) : null}
      </PageArea>
    );
  return (
    <PageArea page={page}>
      <View {...slides} style={{ flex: 1, minHeight: 0, paddingStart: start, paddingEnd: far, paddingBottom: FOOT }}>
        {line}
        {under}
        <ToolTile width={width} pad={pad} style={{ flex: 1, minHeight: 0, overflow: 'hidden', borderRadius: space.radius, paddingTop: 10 }}>
          <FootContext.Provider value={foot ? 128 + more : 0}>
            <View {...measured} style={{ flex: 1, minHeight: 0 }}>
              {children}
            </View>
          </FootContext.Provider>
          {bar}
        </ToolTile>
      </View>
    </PageArea>
  );
}
