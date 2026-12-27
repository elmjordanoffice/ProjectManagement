import { createContext, useContext, useMemo, type ComponentRef, type ReactNode, type Ref } from 'react';
import { View, type ScrollView } from 'react-native';
import { WIDE, type TileSize } from '@almodeer/tokens';
import { useLook } from './look';
import { PageArea, usePage, type Page } from './Page';
import { TileLetters, useTiled } from './tiles/look';
import { Raised, TileGrid } from './tiles/Tile';
import { TilePage } from './tiles/TilePage';
import { Words } from './Words';

export interface BriefProps {
  /** The page's name. A page that has none says so with its large thing. */
  name?: string;
  /** What stands beside the name, quieter: the date. */
  beside?: string;
  /** Nothing of the page is here: it is on its way, or it wasn't to be had. Until its large thing is there to be the page's heading, its name is, and what stands in its place has a tile. */
  waiting?: boolean;
  /** The way back, before the name. */
  back?: ReactNode;
  /** The line's other end: the strip, or a page's small tools. */
  end?: ReactNode;
  /** What the page says: its large thing, the line under it, the ways to look at the page. It stands on the ground itself; what is drawn, listed or asked in it stands in a `Band` that ends it. */
  top: ReactNode;
  /** The parts under it (`Band`). */
  children?: ReactNode;
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
}

/** Under what the page says, more than the tiles are apart. */
const UNDER = 6;

/** What stands at the head of a brief: how far it is from the tiles' own edges, and the page those have. */
const HeadContext = createContext<{ inset: number; page: Page } | null>(null);

/**
 * A page that says one thing. It stands on the ground every page has, starts where the tiles of Today start, and says its
 * one large thing over its parts, each of them a tile, so moving between pages never makes the words jump.
 */
export function Brief({ children, scrollRef, ...head }: BriefProps) {
  return (
    <TilePage scrollRef={scrollRef} head={<BriefHead {...head} />}>
      {children}
    </TilePage>
  );
}

function BriefHead({ name, beside, waiting = false, back, end, top }: Omit<BriefProps, 'children' | 'scrollRef'>) {
  const { layout, scale } = useLook();
  const { space } = useTiled();
  const page = usePage();
  const phone = layout === 'phone';
  const inset = phone ? 6 : 4;
  const head = useMemo(() => ({ inset, page }), [inset, page]);
  const own = useMemo<Page>(() => ({ ...page, width: page.width - inset * 2, wide: (page.width - inset * 2) / scale >= WIDE }), [page, inset, scale]);
  const line = { name, beside, heading: waiting, back, end };
  return (
    <HeadContext.Provider value={head}>
      <PageArea page={own}>
        <View style={{ paddingHorizontal: inset, paddingBottom: space.gap + UNDER }}>
          {phone ? <PhoneLine {...line} /> : <Masthead {...line} />}
          {waiting ? <Band>{top}</Band> : <TileLetters headline>{top}</TileLetters>}
        </View>
      </PageArea>
    </HeadContext.Provider>
  );
}

type LineProps = Pick<BriefProps, 'beside' | 'back' | 'end'> & { name: string | undefined; heading: boolean };

/** One height whatever stands in it, so the large thing starts at the same place on every page. */
function Masthead({ name, beside, heading, back, end }: LineProps) {
  const { scale } = useLook();
  return (
    // Large letters give each thing said a line of its own where the line has no room for all of it.
    <View style={{ minHeight: 72, paddingTop: 28, marginBottom: 8, flexDirection: 'row', flexWrap: scale > 1.3 ? 'wrap' : 'nowrap', alignItems: 'center', columnGap: 14, rowGap: 4 }}>
      {back}
      {name ? (
        <Words as="name" heading={heading ? 1 : undefined}>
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
  return (
    <HeadContext.Provider value={null}>
      <PageArea page={head.page}>
        <TileLetters>
          <View style={{ marginHorizontal: -head.inset, marginTop: space.gap + UNDER, marginBottom: -UNDER }}>
            <TileGrid>{tile}</TileGrid>
          </View>
        </TileLetters>
      </PageArea>
    </HeadContext.Provider>
  );
}
