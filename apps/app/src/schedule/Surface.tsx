import { useEffect, useImperativeHandle, useLayoutEffect, useRef, type ComponentRef, type ReactNode, type Ref, type RefObject } from 'react';
import { FlatList, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useLook } from '../kit/look';
import { useFootRoom } from '../kit/Workbench';
import { isWeb, web } from '../ui/web';
import { mark } from './mark';
import { RowStyle } from './RowStyle';
import { crossing } from './way';

export type Still = ReturnType<typeof useAnimatedStyle>;

export interface SurfaceHandle {
  /** Brings a row into sight, clear of the head and of the bar at the foot. */
  show: (id: string) => void;
  /** Slides to a place along the lines. */
  slideTo: (x: number) => void;
}

/** Where a surface stood when it was last left, kept by the page. `key` says what it showed then. */
export interface Place {
  key: string;
  x: number;
  y: number;
}

export interface SurfaceProps {
  label: string;
  role?: 'list' | 'table';
  width: number;
  /** What stays at the reading side. */
  pane: number;
  head: { height: number; draw: (still?: Still) => ReactNode };
  ids: readonly string[];
  line: (i: number, still?: Still) => ReactNode;
  /** Before the first row, and how high it is. */
  before?: { height: number; draw: ReactNode } | null;
  /** Under every row. */
  under?: ReactNode;
  after?: ReactNode;
  area?: RefObject<ComponentRef<typeof View> | null>;
  /** How far along it opens, once its width is known. */
  opensAt: number | null;
  placeKey: string;
  place: { current: Place | null };
  /** The row that is written in: it stays in sight wherever the surface opens, and as rows come before it. */
  inSight?: string | null;
  /** The least that stays empty under the last row, for a bar that may come over the foot. */
  least?: number;
  /** There is more of it past the window's edge, towards which its rows fade. */
  more?: boolean;
  ref?: Ref<SurfaceHandle>;
}

/**
 * Hundreds of lines under a head that stays, with a pane at the reading side that stays as well. One scroll moves both
 * ways, so a wheel, a drag and a finger do what they do on any page. In a browser every row stands in the page, where a
 * search finds it, and the browser draws the ones in sight; the apps draw them as they come.
 */
export function Surface({ label, role = 'list', width, pane, head, ids, line, before, under, after, area, opensAt, placeKey, place, inSight = null, least = 0, more = false, ref }: SurfaceProps) {
  const { c, dir, rtl, still } = useLook();
  const foot = Math.max(useFootRoom(), least);
  const box = useRef<ComponentRef<typeof View>>(null);
  const list = useRef<FlatList<string>>(null);
  const across = useRef<Animated.ScrollView>(null);
  const node = () => (isWeb ? (box.current as unknown as HTMLElement | null) : null);

  const opened = useRef<string | null>(null);
  useLayoutEffect(() => {
    const at = node();
    if (!at || opensAt === null || opened.current === placeKey) return;
    opened.current = placeKey;
    const was = place.current;
    const x = was?.key === placeKey ? was.x : opensAt;
    at.scrollTo(rtl ? -x : x, was?.y ?? 0);
  }, [opensAt, placeKey, rtl, place]);
  useEffect(() => {
    const at = node();
    if (!at) return;
    const seen = () => {
      if (opened.current) place.current = { key: opened.current, x: Math.abs(at.scrollLeft), y: at.scrollTop };
    };
    at.addEventListener('scroll', seen, { passive: true });
    return () => at.removeEventListener('scroll', seen);
  }, [place]);

  const show = (id: string) => {
    const at = node();
    if (!at) {
      const i = ids.indexOf(id);
      if (i >= 0) list.current?.scrollToIndex({ index: i, viewPosition: 0.3, animated: !still });
      return;
    }
    const row = at.querySelector(`[data-line="${CSS.escape(id)}"]`)?.getBoundingClientRect();
    if (!row) return;
    const seen = at.getBoundingClientRect();
    const [top, bottom] = [seen.top + head.height, seen.bottom - foot];
    if (row.top < top) at.scrollTop -= top - row.top + row.height;
    else if (row.bottom > bottom) at.scrollTop += row.bottom - bottom + row.height;
  };
  const showsAt = inSight === null ? -1 : ids.indexOf(inSight);
  // After the surface has gone to where it opens, which would take the row out of sight again.
  useLayoutEffect(() => {
    if (showsAt >= 0) show(ids[showsAt]!);
  }, [showsAt, opensAt, placeKey]);

  useImperativeHandle(ref, () => ({
    show,
    slideTo: (x) => {
      const at = node();
      if (at) {
        // As the page comes it already stands there: what lands on it must find it at rest.
        at.style.scrollBehavior = still || crossing.goes ? 'auto' : 'smooth';
        at.scrollLeft = rtl ? -x : x;
        at.style.scrollBehavior = 'auto';
      } else across.current?.scrollTo({ x, animated: !still });
    },
  }));

  if (!isWeb) {
    return (
      <Moving key={placeKey} scroller={across} rtl={rtl} opensAt={opensAt ?? 0}>
        {(kept) => (
          <View style={{ width, flex: 1 }}>
            <View style={{ height: head.height, backgroundColor: c.paper, zIndex: 5 }}>{head.draw(kept)}</View>
            <FlatList
              ref={list}
              role={role}
              aria-label={label}
              data={ids}
              keyExtractor={(id) => id}
              ListHeaderComponent={<>{before?.draw}</>}
              ListFooterComponent={<>{after}</>}
              contentContainerStyle={{ paddingBottom: foot }}
              onScrollToIndexFailed={() => undefined}
              renderItem={({ index }) => (
                <>
                  {index === 0 ? under : null}
                  {line(index, kept)}
                </>
              )}
            />
          </View>
        )}
      </Moving>
    );
  }
  // What is reached beside the days is the name, which stays: only a table's cells have to come out from under it.
  return (
    <>
      <RowStyle hover={c.hover} />
      <View
        ref={box}
        role="region"
        aria-label={label}
        tabIndex={-1}
        style={[{ flex: 1, minHeight: 0, direction: dir }, web({ overflow: 'auto', overscrollBehavior: 'contain', outlineStyle: 'none', scrollPaddingTop: head.height, scrollPaddingBottom: foot, scrollPaddingInlineStart: role === 'table' ? pane : 0 })]}
      >
        <View role={role === 'table' ? 'table' : undefined} aria-label={role === 'table' ? label : undefined} style={{ width, minWidth: '100%' }}>
          <View {...mark({ daysHead: '' })} style={[{ height: head.height, backgroundColor: c.paper, zIndex: 6 }, web({ position: 'sticky', top: 0 })]}>{head.draw()}</View>
          <View ref={area}>
            {under}
            {before?.draw}
            <View role={role === 'table' ? 'rowgroup' : 'list'} aria-label={role === 'table' ? undefined : label}>
              {ids.map((_, i) => line(i))}
            </View>
          </View>
          {after}
          <View style={{ height: foot }} />
        </View>
      </View>
      {more ? <View aria-hidden pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, end: 0, width: 28 }, web({ backgroundImage: `linear-gradient(to ${rtl ? 'left' : 'right'}, transparent, ${c.paper})` })]} /> : null}
    </>
  );
}

/** In the apps the days slide under a head and a pane that move along with them, so both stand still. */
function Moving({ scroller, rtl, opensAt, children }: { scroller: Ref<Animated.ScrollView>; rtl: boolean; opensAt: number; children: (still: Still) => ReactNode }) {
  const gone = useSharedValue(0);
  const along = useAnimatedScrollHandler((e) => {
    gone.set(e.contentOffset.x);
  });
  const still = useAnimatedStyle(() => ({ transform: [{ translateX: rtl ? -gone.get() : gone.get() }] }));
  return (
    <Animated.ScrollView ref={scroller} horizontal bounces={false} overScrollMode="never" contentOffset={{ x: opensAt, y: 0 }} onScroll={along} scrollEventThrottle={16} contentContainerStyle={{ flexGrow: 1 }}>
      {children(still)}
    </Animated.ScrollView>
  );
}
