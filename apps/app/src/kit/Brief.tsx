import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { View, type ScrollView } from 'react-native';
import { WIDE, type TileSize } from '@almodeer/tokens';
import { HeadContext, type Head } from './head';
import { useLook } from './look';
import { PageArea, usePage, type Page } from './Page';
import { Raised } from './tiles/Tile';
import { HeadRow, TilePage, useHeadRoom } from './tiles/TilePage';

export interface BriefProps {
  /** The page's name: first in the quiet line under what the page says. A page that has none says so with its large thing. */
  name?: string;
  /** What stands after the name in that line: the date, whose page it is. */
  beside?: string;
  /** The way back, before the heading. */
  back?: ReactNode;
  /** At the end of its row: a page's small tools. */
  end?: ReactNode;
  /** What the page says: its `LargeThing`, with one way on where that is all there is. It stands on the ground itself. */
  top?: ReactNode;
  /** The ways to look at the page (`Views`), under what it says. They are there while this one is on its way too. */
  views?: ReactNode;
  /** What is drawn, listed or asked under it: the first tile. */
  first?: ReactNode;
  /** Nothing of the page is here: it is on its way, or it wasn't to be had. Until its large thing is there to be the page's heading its name is, and `top`, which stands in its place, has the first tile. */
  waiting?: boolean;
  /** The parts under it (`Band`). */
  children?: ReactNode;
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
}

/**
 * A page that says one thing. It stands on the ground every page has, its large thing stands where the title of a page of
 * tiles does, and each of its parts is a tile, so moving between pages never makes the words jump.
 */
export function Brief({ top, views, first, waiting = false, children, scrollRef, ...head }: BriefProps) {
  const under = waiting ? top : first;
  return (
    <TilePage
      scrollRef={scrollRef}
      head={
        <BriefHead {...head}>
          {waiting ? null : top}
          {views}
        </BriefHead>
      }
    >
      {under ? <Band>{under}</Band> : null}
      {children}
    </TilePage>
  );
}

function BriefHead({ name, beside, back, end, children }: Pick<BriefProps, 'name' | 'beside' | 'back' | 'end' | 'children'>) {
  const { scale } = useLook();
  const { over, sides, under } = useHeadRoom();
  const page = usePage();
  const { headed, heads } = useHeads();
  const head = useMemo<Head>(() => ({ name, beside, back, end, heads }), [name, beside, back, end, heads]);
  const own = useMemo<Page>(() => ({ ...page, width: page.width - sides * 2, wide: (page.width - sides * 2) / scale >= WIDE }), [page, sides, scale]);
  return (
    <HeadContext.Provider value={head}>
      <PageArea page={own}>
        <View style={{ paddingTop: over, paddingHorizontal: sides, paddingBottom: under }}>
          {headed || !name ? null : <HeadRow title={name} line={beside} back={back} end={end} />}
          {children}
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

/** Part of a page, on a tile the page's width across; two of `half` that follow each other stand side by side. */
export function Band({ size = 'full', children }: { ground?: string; close?: boolean; near?: boolean; size?: TileSize; children: ReactNode }) {
  return (
    <Raised size={size} band>
      {children}
    </Raised>
  );
}
