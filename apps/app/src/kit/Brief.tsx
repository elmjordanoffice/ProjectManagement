import { createContext, useContext, useLayoutEffect, useMemo, useReducer, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { ScrollView, View, type LayoutChangeEvent } from 'react-native';
import { bandPad, contentWidth, WIDE } from '@almodeer/tokens';
import { slides } from './frame/useAside';
import { FrameTop, useScroller } from './frame/FrameTop';
import { useKeptClear } from './frame/room';
import { Ground, type GroundRole } from './Ground';
import { useLook } from './look';
import { Words } from './Words';

/** How a page is arranged: by the width its content really gets, not by the window's. */
export interface Page {
  /** The content's width, in points. */
  width: number;
  /** Two or three columns; one below 900. Larger text counts as width taken away. */
  wide: boolean;
  /** Above and below a band, and between the parts of a column. */
  pad: number;
}

const PageContext = createContext<Page | null>(null);

export function usePage(): Page {
  const page = useContext(PageContext);
  if (!page) throw new Error('usePage outside a page frame');
  return page;
}

/** Measures the width a page's content gets, starting from what the window should give it, so nothing jumps once it is known. */
export function usePageWidth(): { page: Page; measure: (e: LayoutChangeEvent) => void } {
  const look = useLook();
  const expected = contentWidth(look.window.width, look.columns);
  const [measured, setMeasured] = useState<{ window: string; width: number } | null>(null);
  const at = `${look.window.width} ${look.columns.start}`;
  const width = measured?.window === at ? measured.width : expected;
  const page = useMemo<Page>(() => ({ width, wide: width / look.scale >= WIDE, pad: bandPad[look.layout] }), [width, look.scale, look.layout]);
  return { page, measure: (e) => setMeasured({ window: at, width: Math.floor(e.nativeEvent.layout.width) }) };
}

export function PageArea({ page, children }: { page: Page; children: ReactNode }) {
  return <PageContext.Provider value={page}>{children}</PageContext.Provider>;
}

/** The content's own place across the window: past the bars, and no wider than the design's widest. */
export function Across({ children, onLayout }: { children: ReactNode; onLayout?: (e: LayoutChangeEvent) => void }) {
  const { columns, dir } = useLook();
  return (
    <View {...slides} style={{ paddingStart: columns.start, paddingEnd: columns.end, direction: dir }}>
      <View onLayout={onLayout} style={{ width: '100%', maxWidth: columns.max, alignSelf: 'center' }}>
        {children}
      </View>
    </View>
  );
}

export interface BriefProps {
  /** The page's name, or a greeting. A page that has none says so with its large thing. */
  name?: string;
  /** What stands beside the name, quieter: the date. */
  beside?: string;
  /** One of the four spaces' own pages. On a phone the tab bar already says where the reader is, so the line is left out. */
  home?: boolean;
  /** Nothing of the page is here: it is on its way, or it wasn't to be had. Until its large thing is there to be the page's heading, its name is, on a phone too. */
  waiting?: boolean;
  /** The way back, before the name. */
  back?: ReactNode;
  /** The line's other end: the strip, or a page's small tools. */
  end?: ReactNode;
  /** The first part: the large thing, its picture and its action. It starts 96 from the top on every brief. */
  top: ReactNode;
  /** The bands under it (`Band`). */
  children?: ReactNode;
  /** The ground of the first part: `quiet` on a phone whose page opens with a deck of cards. */
  starts?: GroundRole;
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
}

/** The last band's ground is the page's foot's, so a short page never ends in the middle of the window. */
interface Last {
  /** Counts up whenever a band comes, goes or changes its ground: then each says its own again, in the order they stand in. */
  round: number;
  again: () => void;
  says: (ground: GroundRole) => void;
}

const LastContext = createContext<Last>({ round: 0, again: () => undefined, says: () => undefined });

/** What the page ends in: its last band's ground, whichever part of the page draws that band, or the first part's where there is no band. */
function useLast(first: GroundRole): { ground: GroundRole; last: Last } {
  const [round, again] = useReducer((n: number) => n + 1, 0);
  const [ground, setGround] = useState<GroundRole | null>(null);
  const said = useRef<GroundRole | null>(null);
  const last = useMemo<Last>(() => ({ round, again, says: (of) => void (said.current = of) }), [round]);
  // The page's own effect comes after its bands', and before anything is painted.
  useLayoutEffect(() => {
    setGround(said.current);
    said.current = null;
  }, [round]);
  return { ground: ground ?? first, last };
}

/** Tells the page which ground this band lays. */
function useSaysGround(ground: GroundRole): void {
  const { round, again, says } = useContext(LastContext);
  useLayoutEffect(() => says(ground), [round, says, ground]);
  useLayoutEffect(() => {
    again();
    return again;
  }, [again, ground]);
}

/**
 * A page that says one thing. Its line, its large thing and its bands stand where they stand on every other brief, so
 * moving between pages never makes the words jump. It fills the window under the bars and scrolls.
 */
export function Brief({ name, beside, home = false, waiting = false, back, end, top, children, starts = 'paper', scrollRef }: BriefProps) {
  const look = useLook();
  const { page, measure } = usePageWidth();
  const scroller = useScroller(scrollRef);
  const kept = useKeptClear();
  const { ground: ends, last } = useLast(starts);
  const phone = look.layout === 'phone';
  // The page's foot is clear of a phone's tab bar, and takes the last band's colour. A band brings the space above it, so
  // what is under the last one, where it has no colour of its own to end in, is the foot's.
  const foot = (phone ? 120 : 8) + (children && ends === 'paper' ? page.pad : 0);
  return (
    <PageArea page={page}>
      <ScrollView ref={scroller} style={[{ flex: 1, backgroundColor: look.c.paper }, kept]} contentContainerStyle={{ flexGrow: 1 }}>
        <Ground of={starts}>
          {phone ? <FrameTop /> : null}
          <Across onLayout={measure}>
            {!phone ? (
              <Masthead name={name} beside={beside} heading={waiting} back={back} end={end} />
            ) : home && !waiting && !end ? (
              <View style={{ height: 8 }} />
            ) : (
              <PhoneLine name={home && !waiting ? undefined : name} beside={beside} heading={waiting} back={back} end={end} />
            )}
            {top}
          </Across>
        </Ground>
        <LastContext.Provider value={last}>{children}</LastContext.Provider>
        {/* Behind the first part: with no band between them, it would cut off the glow under a button that part ends in. */}
        <Ground of={ends} style={{ minHeight: foot, flexGrow: 1, zIndex: -1 }} />
      </ScrollView>
    </PageArea>
  );
}

type LineProps = Pick<BriefProps, 'beside' | 'back' | 'end'> & { name: string | undefined; heading: boolean };

/** One height whatever stands in it, so the large thing starts at the same place on every page. */
function Masthead({ name, beside, heading, back, end }: LineProps) {
  const { scale } = useLook();
  return (
    // Large letters give each thing said a line of its own where the line has no room for all of it.
    <View style={{ minHeight: 76, paddingTop: 32, marginBottom: 20, flexDirection: 'row', flexWrap: scale > 1.3 ? 'wrap' : 'nowrap', alignItems: 'center', columnGap: 14, rowGap: 4 }}>
      {back}
      {name ? (
        <Words weight="600" heading={heading ? 1 : undefined}>
          {name}
        </Words>
      ) : null}
      {beside ? <Words tone="mute">{beside}</Words> : null}
      {end ? <View style={{ marginStart: 'auto', flexDirection: 'row', alignItems: 'center', gap: 12 }}>{end}</View> : null}
    </View>
  );
}

function PhoneLine({ name, beside, heading, back, end }: LineProps) {
  const { scale } = useLook();
  return (
    // Large letters get a line for each end of it.
    <View style={{ minHeight: 32, flexDirection: 'row', flexWrap: scale > 1.3 ? 'wrap' : 'nowrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
        {back}
        {name ? (
          <Words as="note" weight="500" heading={heading ? 1 : undefined}>
            {name}
          </Words>
        ) : null}
        {beside ? (
          <Words as="note" tone="mute">
            {beside}
          </Words>
        ) : null}
      </View>
      {end}
    </View>
  );
}

/**
 * Part of a page, the page's width across, a band's space under whatever comes before it. On `quiet` it is a band that
 * changes the subject; its marks and labels know their ground.
 */
export function Band({ ground = 'paper', close = false, near = false, children }: { ground?: GroundRole; /** Straight under the part before it: nothing between them. */ close?: boolean; /** Half the space at its start: what is asked in it belongs to what stands over it, and a phone shows both. */ near?: boolean; children: ReactNode }) {
  const { pad } = usePage();
  useSaysGround(ground);
  return (
    <Ground of={ground} style={[{ marginTop: close ? 0 : near ? pad / 2 : pad }, ground === 'paper' ? null : { paddingTop: near ? pad / 2 : pad, paddingBottom: pad }]}>
      <Across>{children}</Across>
    </Ground>
  );
}

/** The parts of a column, a band's space apart. */
export function Pile({ children }: { children: ReactNode }) {
  return <View style={{ gap: usePage().pad }}>{children}</View>;
}

const ColsContext = createContext<{ width: number; gutter: number } | null>(null);

/** Columns side by side, from the same twelve on every page. In one column they stand under each other, `apart` between them. */
export function Cols({ apart, children }: { apart?: number; children: ReactNode }) {
  const { columns } = useLook();
  const page = usePage();
  const cols = useMemo(() => ({ width: page.width, gutter: columns.gutter }), [page.width, columns.gutter]);
  return (
    <ColsContext.Provider value={cols}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: columns.gutter, rowGap: apart ?? page.pad }}>{children}</View>
    </ColsContext.Provider>
  );
}

/** What `air` leaves at a part's end, more than the space between two columns: its rows end there, and another part's begin. */
const AIR = 40;

/** `of` twelve columns where the page is wide, `narrow` of them where it isn't, and the whole width on a phone. `air`: another part stands beside it whose rows aren't to run into its own. */
export function Col({ of, narrow = 12, air = false, children }: { of: number; narrow?: number; air?: boolean; children: ReactNode }) {
  const cols = useContext(ColsContext);
  if (!cols) throw new Error('Col outside Cols');
  const { layout } = useLook();
  const { wide } = usePage();
  const span = layout === 'phone' ? 12 : wide ? of : narrow;
  const one = (cols.width - cols.gutter * 11) / 12;
  // A hair less than its share, so three parts of a width never wrap for a rounding.
  return <View style={{ width: Math.floor((one * span + cols.gutter * (span - 1)) * 10) / 10, minWidth: 0, paddingEnd: air && span < 12 ? AIR : 0 }}>{children}</View>;
}
