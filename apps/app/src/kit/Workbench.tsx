import { createContext, useContext, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { movement } from '@almodeer/tokens';
import { PageArea, usePageWidth } from './Brief';
import { Fade } from './Fade';
import { FrameTop, useScroller } from './frame/FrameTop';
import { useKeptClear } from './frame/room';
import { Stuck, STUCK } from './frame/Stuck';
import { Ground } from './Ground';
import { useLook } from './look';
import { Words } from './Words';

export interface WorkbenchProps {
  name: string;
  /** How many and how they stand, quieter: "28 tasks, 5 late". */
  count?: string;
  back?: ReactNode;
  /** The ways to look at the same things. Beside the name; on a phone under it. */
  views?: ReactNode;
  /** The line's other end: the few tools, and the one action. */
  end?: ReactNode;
  /** One more line, of filters. */
  row?: ReactNode;
  /** On a phone, the one control in the place of the views and the count (`Showing`). It stays under the bar as the page scrolls. */
  one?: ReactNode;
  /** What waits for a decision, floating over the foot of the tool. */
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
export function BenchLine({ name, back, beside, views, end }: Pick<WorkbenchProps, 'name' | 'back' | 'views' | 'end'> & { beside?: ReactNode }) {
  const { layout, scale } = useLook();
  const phone = layout === 'phone';
  // With larger text the line's parts take lines of their own rather than push one another out of the window.
  const loose = scale >= 1.25;
  return (
    <View style={{ minHeight: phone ? 48 : 56, flexDirection: 'row', flexWrap: loose ? 'wrap' : 'nowrap', alignItems: 'center', gap: phone ? 10 : 16 }}>
      {back}
      <Words as={phone ? 'title' : 'name'} heading={1} landing style={loose ? { flexShrink: 1 } : undefined}>
        {name}
      </Words>
      {beside}
      {/* Its words begin inside their own targets. */}
      {views ? <View style={{ marginStart: loose ? 9 : 25, flexShrink: loose ? 1 : 0 }}>{views}</View> : null}
      {end ? <View style={{ marginStart: 'auto', flexDirection: 'row', alignItems: 'center', gap: 6 }}>{end}</View> : null}
    </View>
  );
}

/** A page whose tool owns the window: one compact line, one line of filters, and the rest is the tool's. */
export function Workbench({ name, count, back, views, end, row, one, foot, flow = false, children }: WorkbenchProps) {
  const { c, columns, dir, layout, scale, still } = useLook();
  const { page, measure } = usePageWidth();
  const scroller = useScroller();
  const phone = layout === 'phone';
  const alone = phone && !!one;
  const kept = useKeptClear(alone ? STUCK : 0);
  const line = (
    <View style={{ paddingEnd: phone ? 0 : EDGE }}>
      <BenchLine
        name={name}
        back={back}
        beside={
          count && !alone ? (
            <Words as="note" tone="mute">
              {count}
            </Words>
          ) : null
        }
        views={phone ? null : views}
        end={end}
      />
    </View>
  );
  const under = (
    <>
      {views && phone && !alone ? <View style={{ marginTop: 2, marginBottom: 8 }}>{views}</View> : null}
      {row ? <View style={{ minHeight: phone ? 44 : 48, flexDirection: 'row', flexWrap: phone && scale < 1.6 ? 'nowrap' : 'wrap', alignItems: 'center', alignContent: 'center', columnGap: 16, rowGap: 8, paddingEnd: phone ? 0 : EDGE }}>{row}</View> : null}
    </>
  );
  const bar = (
    <>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', bottom: 0, start: phone ? 0 : columns.start - 14, end: 0, opacity: foot ? 1 : 0, transitionProperty: 'opacity', transitionDuration: still ? movement.reducedFade : movement.standard }}>
        <Fade height={phone ? 208 : 132} over={phone ? 56 : 44} />
      </Animated.View>
      {foot ? (
        <View role="region" aria-label={name} pointerEvents="box-none" style={{ position: 'absolute', bottom: phone ? 94 : 20, start: phone ? 16 : columns.start, end: phone ? 16 : EDGE }}>
          {foot}
        </View>
      ) : null}
    </>
  );

  if (phone || flow) {
    return (
      <PageArea page={page}>
        <Ground of="paper" style={{ flex: 1, direction: dir }}>
          <ScrollView
            ref={scroller}
            style={[{ flex: 1, backgroundColor: c.paper }, kept]}
            contentContainerStyle={{ flexGrow: 1, paddingTop: phone ? 8 : 12, paddingStart: columns.start, paddingEnd: phone ? columns.end : 0, paddingBottom: phone ? (foot ? 204 : 128) : foot ? 128 : 40 }}
          >
            {phone ? <FrameTop inset={0} /> : null}
            {line}
            {alone ? <Stuck>{one}</Stuck> : null}
            {under}
            <View onLayout={measure} style={phone ? null : { marginEnd: EDGE }}>
              {children}
            </View>
          </ScrollView>
          {bar}
        </Ground>
      </PageArea>
    );
  }
  return (
    <PageArea page={page}>
      <Ground of="paper" style={{ flex: 1, direction: dir }}>
        <View style={{ flex: 1, minHeight: 0, paddingTop: 12, paddingStart: columns.start }}>
          {line}
          {under}
          <FootContext.Provider value={foot ? 128 : 0}>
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
