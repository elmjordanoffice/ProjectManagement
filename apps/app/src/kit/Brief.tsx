import { useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { View, type ScrollView } from 'react-native';
import { WIDE, type TileSize } from '@almodeer/tokens';
import { HeadContext, type Head } from './head';
import { useLook } from './look';
import { PageArea, usePage, type Page } from './Page';
import { useTiled } from './tiles/look';
import { Raised, TileGrid } from './tiles/Tile';
import { HeadRow, TilePage, useHeadRoom } from './tiles/TilePage';

export interface BriefProps {
  /** The page's name: first in the quiet line under what the page says. A page that has none says so with its large thing. */
  name?: string;
  /** What stands after the name in that line: the date, whose page it is. */
  beside?: string;
  /** Nothing of the page is here: it is on its way, or it wasn't to be had. Until its large thing is there to be the page's heading, its name is, and what stands in its place has a tile. */
  waiting?: boolean;
  /** The way back, before the heading. */
  back?: ReactNode;
  /** At the end of its row: a page's small tools. */
  end?: ReactNode;
  /** What the page says: its `LargeThing`, and the ways to look at the page. It stands on the ground itself; what is drawn, listed or asked in it stands in a `Band` that ends it. */
  top?: ReactNode;
  /** The parts under it (`Band`). */
  children?: ReactNode;
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
}

/**
 * A page that says one thing. It stands on the ground every page has, its large thing stands where the title of a page of
 * tiles does, and each of its parts is a tile, so moving between pages never makes the words jump.
 */
export function Brief({ children, scrollRef, ...head }: BriefProps) {
  return (
    <TilePage scrollRef={scrollRef} head={<BriefHead {...head} />}>
      {children}
    </TilePage>
  );
}

function BriefHead({ name, beside, waiting = false, back, end, top }: Omit<BriefProps, 'children' | 'scrollRef'>) {
  const { scale } = useLook();
  const { over, sides, under } = useHeadRoom();
  const page = usePage();
  const { headed, heads } = useHeads();
  const head = useMemo<Head>(() => ({ name, beside, back, end, heads, sides, under, page }), [name, beside, back, end, heads, sides, under, page]);
  const own = useMemo<Page>(() => ({ ...page, width: page.width - sides * 2, wide: (page.width - sides * 2) / scale >= WIDE }), [page, sides, scale]);
  return (
    <HeadContext.Provider value={head}>
      <PageArea page={own}>
        <View style={{ paddingTop: over, paddingHorizontal: sides, paddingBottom: under }}>
          {headed || !name ? null : <HeadRow title={name} line={beside} back={back} end={end} />}
          {waiting ? <Band>{top}</Band> : top}
        </View>
      </PageArea>
    </HeadContext.Provider>
  );
}

/** Whether a large thing in the head is the page's heading. It says so before anything is painted, so the name never shows in its place. */
function useHeads(): { headed: boolean; heads: Head['heads'] } {
  const count = useRef(0);
  const [headed, setHeaded] = useState(true);
  const heads = useCallback(() => {
    count.current += 1;
    setHeaded(true);
    return () => {
      count.current -= 1;
      setHeaded(count.current > 0);
    };
  }, []);
  // After the effects of whatever stands in the head.
  useLayoutEffect(() => setHeaded(count.current > 0), []);
  return { headed, heads };
}

/** Part of a page, on a tile the page's width across; two of `half` that follow each other stand side by side. In `top` it holds what is drawn, listed or asked there, and is the last thing in it. */
export function Band({ size = 'full', children }: { ground?: string; close?: boolean; near?: boolean; size?: TileSize; children: ReactNode }) {
  const head = useContext(HeadContext);
  const { space } = useTiled();
  const tile = (
    <Raised size={size} band>
      {children}
    </Raised>
  );
  if (!head) return tile;
  const { sides, under, page } = head;
  return (
    <HeadContext.Provider value={null}>
      <PageArea page={page}>
        <View style={{ marginHorizontal: -sides, marginTop: under, marginBottom: space.gap - under }}>
          <TileGrid>{tile}</TileGrid>
        </View>
      </PageArea>
    </HeadContext.Provider>
  );
}
