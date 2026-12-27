import { createContext, useContext, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { movement } from '@almodeer/tokens';
import { Measured } from '../ui/Measured';
import { web } from '../ui/web';
import { PageArea, usePageWidth } from './Brief';
import { Fade } from './Fade';
import { slides } from './frame/useAside';
import { FrameTop, useScroller } from './frame/FrameTop';
import { OwnTop } from './frame/OwnTop';
import { PageInFrameContext, TAB_BAR, useKeptClear } from './frame/room';
import { Stuck, STUCK } from './frame/Stuck';
import { TOP_BAR } from './frame/TopBar';
import { Ground } from './Ground';
import { useLook } from './look';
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

/** Between the tool and the window's far edge. */
const EDGE = 24;

const FootContext = createContext(0);

/** What a tool with a scroll of its own leaves empty under its last row, so nothing stays behind the bar at the foot. */
export function useFootRoom(): number {
  return useContext(FootContext);
}

/** The one line over a tool: its name, what is said beside it, its views, and at the line's other end the few tools. */
export function BenchLine({ name, back, beside, views, end, whole = false }: Pick<WorkbenchProps, 'name' | 'back' | 'views' | 'end'> & { beside?: ReactNode; /** The name keeps its one line, and what is said beside it takes a second. */ whole?: boolean }) {
  const { layout, scale } = useLook();
  const phone = layout === 'phone';
  // With larger text the line's parts take lines of their own rather than push one another out of the window.
  const loose = scale >= 1.25;
  const title = (
    <Words as={phone ? 'title' : 'name'} heading={1} landing style={loose ? { flexShrink: 1 } : whole ? { flexShrink: 0 } : undefined}>
      {name}
    </Words>
  );
  return (
    <View style={{ minHeight: phone ? 48 : 56, flexDirection: 'row', flexWrap: loose ? 'wrap' : 'nowrap', alignItems: 'center', gap: phone ? 10 : 16 }}>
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
          {title}
          {beside}
        </>
      )}
      {/* Its words begin inside their own targets. */}
      {views ? <View style={{ marginStart: loose ? 9 : 25, flexShrink: loose ? 1 : 0 }}>{views}</View> : null}
      {end ? <View style={{ marginStart: phone ? 0 : 'auto', maxWidth: '100%', flexDirection: 'row', flexWrap: loose ? 'wrap' : 'nowrap', alignItems: 'center', gap: 6 }}>{end}</View> : null}
    </View>
  );
}

/** A page whose tool owns the window: one compact line, one line of filters, and the rest is the tool's. */
export function Workbench({ name, count, news, back, views, end, row, one, foot, flow = false, children }: WorkbenchProps) {
  const { c, columns, dir, layout, scale, still } = useLook();
  const { page, measure } = usePageWidth();
  const scroller = useScroller();
  const phone = layout === 'phone';
  const alone = phone && !!one;
  const { page: told, dock } = useContext(PageInFrameContext);
  /** The frame's two bars gave way: the page has its own name at its head, and its action at its foot. */
  const own = phone && !!told?.alone;
  const [head, setHead] = useState(TOP_BAR);
  const [act, setAct] = useState<number>(TAB_BAR.height);
  /** How much higher the bar is than one of one line: words of twice the size give it several. */
  const more = Math.max(0, act - TAB_BAR.height);
  const lowest = useSafeAreaInsets().bottom;
  /** Where the page scrolls as a whole, its parts stand on it one by one. */
  const each = flow ? slides : null;
  const kept = useKeptClear(alone ? STUCK : 0);
  const line = (
    <View {...each} style={{ paddingEnd: phone ? 0 : EDGE }}>
      <BenchLine
        name={name}
        back={back}
        beside={
          <>
            {count && !alone ? (
              <Words as="note" tone="mute">
                {count}
              </Words>
            ) : null}
            {news}
          </>
        }
        views={phone ? null : views}
        end={end}
        whole={!phone && !!news}
      />
    </View>
  );
  const under = (
    <>
      {views && phone && !alone ? <View style={{ marginTop: 2, marginBottom: 8 }}>{views}</View> : null}
      {row ? <View {...each} style={{ minHeight: phone ? 44 : 48, flexDirection: 'row', flexWrap: phone && scale < 1.6 ? 'nowrap' : 'wrap', alignItems: 'center', alignContent: 'center', columnGap: 16, rowGap: 8, paddingEnd: phone ? 0 : EDGE }}>{row}</View> : null}
    </>
  );
  const bar = (
    <>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', bottom: 0, start: phone ? 0 : columns.start - 14, end: 0, opacity: foot ? 1 : 0, transitionProperty: 'opacity', transitionDuration: still ? movement.reducedFade : movement.standard }}>
        <Fade height={own ? Math.max(TAB_BAR.up, lowest) + act + 52 : (phone ? 208 : 132) + more} over={phone ? 56 : 44} />
      </Animated.View>
      {own ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', bottom: Math.max(TAB_BAR.up, lowest), start: 16, end: 16, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'flex-end', gap: 10 }}>
          {foot ? (
            // Its action is level with Deputy's button, whatever stands over it.
            <Measured role="region" aria-label={name} onSize={({ height }) => setAct(height)} style={{ flex: 1, minWidth: 0, minHeight: TAB_BAR.height, justifyContent: 'flex-end', paddingBottom: (TAB_BAR.height - 50) / 2 }}>
              {foot}
            </Measured>
          ) : null}
          {dock}
        </View>
      ) : foot ? (
        <Measured {...slides} role="region" aria-label={name} pointerEvents="box-none" onSize={({ height }) => setAct(height)} style={{ position: 'absolute', bottom: phone ? 94 : 20, start: phone ? 16 : columns.start, end: phone ? 16 : EDGE }}>
          {foot}
        </Measured>
      ) : null}
    </>
  );

  if (phone || flow) {
    return (
      <PageArea page={page}>
        <Ground of="paper" style={{ flex: 1, direction: dir }}>
          <ScrollView
            ref={scroller}
            style={[{ flex: 1, backgroundColor: c.paper }, kept, own ? web({ scrollPaddingTop: head + 16 }) : null]}
            contentContainerStyle={{ flexGrow: 1, paddingTop: own ? head : phone ? 8 : 12, paddingStart: columns.start, paddingEnd: phone ? columns.end : 0, paddingBottom: phone ? (foot ? 204 + more : 128) : foot ? 128 + more : 40 }}
          >
            {own ? null : (
              <>
                {phone ? <FrameTop inset={0} /> : null}
                {line}
              </>
            )}
            {alone ? <Stuck>{one}</Stuck> : null}
            {under}
            <View {...slides} onLayout={measure} style={phone ? null : { marginEnd: EDGE }}>
              {children}
            </View>
          </ScrollView>
          {own ? <OwnTop name={name} state={count} end={end} height={head} onHeight={setHead} /> : null}
          {bar}
        </Ground>
      </PageArea>
    );
  }
  return (
    <PageArea page={page}>
      <Ground of="paper" style={{ flex: 1, direction: dir }}>
        <View {...slides} style={{ flex: 1, minHeight: 0, paddingTop: 12, paddingStart: columns.start }}>
          {line}
          {under}
          <FootContext.Provider value={foot ? 128 + more : 0}>
            <View onLayout={measure} style={{ flex: 1, minHeight: 0, marginEnd: EDGE }}>
              {children}
            </View>
          </FootContext.Provider>
        </View>
        {bar}
      </Ground>
    </PageArea>
  );
}
