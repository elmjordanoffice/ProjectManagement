import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { bandPad, contentWidth, WIDE } from '@almodeer/tokens';
import { slides } from './frame/useAside';
import { useLook } from './look';

/** How a page is arranged: by the width its content really gets, not by the window's. */
export interface Page {
  /** The content's width, in points. */
  width: number;
  /** Two or three columns; one below 900. Larger text counts as width taken away. */
  wide: boolean;
  /** Between the parts of a column. */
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

/** The parts of a column, one under the other. */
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
