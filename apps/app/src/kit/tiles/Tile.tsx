import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { bandBetween, corner, leadLight, tileColumns, tileLift, tileWidth, WIDE, type TileColumns, type TileSize } from '@almodeer/tokens';
import { Face } from '../../drawings/marks';
import { Icon } from '../../ui/Icon';
import { ArrowUpRightIcon } from '../../ui/icons';
import { Tooltip } from '../../ui/Tooltip';
import { OFF_PAPER } from '../../ui/web';
import { PageArea, usePage, type Page } from '../Page';
import { edge } from '../edge';
import { Ground } from '../Ground';
import type { Press, Way } from '../hand';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import type { SidesProps, TileProps } from './contract';
import { OnTile, useTiled } from './look';
import { useRealWidth } from './useRealWidth';

/** `stacked`: the width of the stack a tile stands in, which is its own. */
export const GridContext = createContext<{ width: number; columns: TileColumns; stacked?: number; fills?: boolean } | null>(null);
const RoomContext = createContext<{ width: number; columns: TileColumns; pad: number }>({ width: 320, columns: 2, pad: 0 });

/** The width a tile's content gets, before letters are larger, what the tile leaves at its edges, and how the page's tiles stand. */
export const useTileRoom = () => useContext(RoomContext);

/**
 * Tiles in the order they are read, as many to a row as the width they really get has room for: twelve columns, six, or a
 * phone's two. A row that isn't full is filled by the tiles in it, so a page never has a hole.
 */
export function TileGrid({ children }: { children: ReactNode }) {
  const { scale } = useLook();
  const { space } = useTiled();
  const { width, ...measured } = useRealWidth(usePage().width);
  const grid = useMemo(() => ({ width, columns: tileColumns(width, scale) }), [width, scale]);
  return (
    <GridContext.Provider value={grid}>
      <View {...measured} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.gap }}>
        {children}
      </View>
    </GridContext.Provider>
  );
}

/**
 * Starts a group: what needs the person, how things stand, what can wait. The first group needs none, since the page's own line
 * is its heading. `end`: what waits in the whole of it, as `Act`s after its name.
 */
export function GroupHeading({ children, end }: { children: string; end?: ReactNode }) {
  const { layout } = useLook();
  return (
    <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 24, rowGap: 12, paddingTop: layout === 'phone' ? 20 : 22, paddingHorizontal: layout === 'phone' ? 6 : 4, paddingBottom: 3 }}>
      <Words as="title" heading={2} style={{ flexShrink: 1, marginEnd: 'auto' }}>
        {children}
      </Words>
      {end}
    </View>
  );
}

/**
 * Tiles one under the other in the place of one, beside a tile that is taller than each of them. Each is as tall as what it
 * holds, and so is the one beside them, with `fits`: only where nothing stands under the row, as with `fits`. With `fills` they
 * share what the row leaves, so that they end where the tile beside them does.
 */
export function TileStack({ size, fills = false, children }: { size: TileSize; fills?: boolean; children: ReactNode }) {
  const { scale } = useLook();
  const { space } = useTiled();
  const grid = useContext(GridContext);
  if (!grid) throw new Error('TileStack outside TileGrid');
  const share = tileWidth(size, grid.width, space.gap, scale);
  const { width, ...measured } = useRealWidth(share);
  const stacked = useMemo(() => ({ ...grid, stacked: width, fills }), [grid, width, fills]);
  return (
    <GridContext.Provider value={stacked}>
      <View {...measured} style={{ alignSelf: fills ? undefined : 'flex-start', flexBasis: share, flexGrow: 1, flexShrink: 1, minWidth: 0, gap: space.gap }}>
        {children}
      </View>
    </GridContext.Provider>
  );
}

/**
 * The one large tile that a tool stands on, `width` across inside. A page whose tool owns the window has nothing else on its
 * ground but the line at its head. A phone's is a sheet from edge to edge, so the tool keeps the whole of its width.
 */
export function ToolTile({ width, pad, style, children }: { width: number; pad: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <OnTile tone="plain">
      <Holds width={width} pad={pad} style={style}>
        {children}
      </Holds>
    </OnTile>
  );
}

function Holds({ width, pad, style, children }: { width: number; pad: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { appearance, scale } = useLook();
  const { line } = useTiled();
  const room = useMemo(() => ({ width, columns: tileColumns(width, scale), pad }), [width, scale, pad]);
  return (
    <RoomContext.Provider value={room}>
      <Ground of="paper" style={[{ paddingHorizontal: pad }, corner, line ? edge(line) : { boxShadow: tileLift[appearance].tile }, style]}>
        {children}
      </Ground>
    </RoomContext.Provider>
  );
}

/** One tile of a page. Its name is its heading, and the round arrow at its corner opens the page that holds the rest. */
export function Tile(props: TileProps) {
  return <Raised {...props} />;
}

/** A tile, or a page's part as a tile (`band`): with more between the parts of its column. */
export function Raised({ tone = 'plain', size = 'half', fits = false, ...rest }: TileProps & { band?: boolean }) {
  const { scale } = useLook();
  const { space } = useTiled();
  const grid = useContext(GridContext);
  if (!grid) throw new Error('Tile outside TileGrid');
  // Three to a row on a desktop stand at one height, whatever each holds.
  const least = size === 'third' && grid.columns !== 2 ? 246 : undefined;
  const share = grid.stacked ?? tileWidth(size, grid.width, space.gap, scale);
  // One that has a row to itself is wider than its share.
  const { width, ...measured } = useRealWidth(share);
  return (
    <View {...measured} style={grid.stacked ? (grid.fills ? { flexGrow: 1 } : null) : { alignSelf: fits ? 'flex-start' : undefined, flexBasis: share, flexGrow: 1, flexShrink: 1, minWidth: 0, minHeight: least }}>
      <OnTile tone={tone}>
        <Inside {...rest} tone={tone} width={width} columns={grid.columns} />
      </OnTile>
    </View>
  );
}

function Inside({ name, record, under, who, open, tone = 'plain', band = false, width, columns, children }: Omit<TileProps, 'size' | 'fits'> & { band?: boolean; width: number; columns: TileColumns }) {
  const { appearance, layout, plain, rtl, scale } = useLook();
  const { space, line } = useTiled();
  const lead = tone === 'lead';
  const { pad } = space;
  const between = band ? bandBetween[layout] : pad;
  const room = useMemo(() => ({ width: Math.floor(width - pad * 2), columns, pad }), [width, pad, columns]);
  // With larger text a narrow tile's name has no room for a long word beside the face and the arrow: they stand over it.
  const apart = (!!who || !!open) && room.width / scale < 200 && scale >= 1.25;
  // A part made for any page asks how wide its page is: in a tile that is the tile.
  const page = useMemo<Page>(() => ({ width: room.width, wide: room.width / scale >= WIDE, pad: between }), [room, scale, between]);
  const lit: ViewStyle | null = lead && !plain ? { backgroundImage: leadLight(appearance, rtl) } : null;
  return (
    <RoomContext.Provider value={room}>
      <Ground
        of="paper"
        testID={lead ? 'tile-lead' : 'tile'}
        style={[{ flexGrow: 1, borderRadius: space.radius, ...corner, padding: pad }, line ? edge(line) : { boxShadow: tileLift[appearance].tile }, lit]}
      >
        {name ? (
          <View style={{ flexDirection: apart ? 'column' : 'row', alignItems: apart ? 'stretch' : 'center', gap: apart ? 4 : 12, minHeight: apart ? ROUND : 28, marginBottom: 4 }}>
            {who ? <Face {...who} size="tile" /> : null}
            <View style={{ flex: apart ? undefined : 1, minWidth: 0, marginTop: apart && !who ? ROUND : 0 }}>
              <Words as="name" heading={2} record={record ? 'longer' : undefined}>
                {name}
              </Words>
              {under ? (
                <Words as="small" weight="400" tone="mute" record={record ? 'longer' : undefined}>
                  {under}
                </Words>
              ) : null}
            </View>
            {open ? apart ? <View style={{ position: 'absolute', top: 0, end: 0 }}><CornerArrow way={open} /></View> : <CornerArrow way={open} beside={!!who} /> : null}
          </View>
        ) : null}
        <PageArea page={page}>{children}</PageArea>
      </Ground>
    </RoomContext.Provider>
  );
}

/** Where a finger lands is 44; the round itself is 36, and stands where the tile's padding ends. */
const HIT = 44;
const ROUND = 36;

/** The round arrow at a tile's corner: as far from its top as from its side, however many lines the name takes. `beside` a face it stands at the face's height. */
export function CornerArrow({ way, beside = false }: { way: Way; beside?: boolean }) {
  const { c } = useLook();
  const { soft, softHover, line } = useTiled();
  const { words, said, ...to } = way;
  return (
    <Target {...OFF_PAPER} to={to as Press} aria-label={said ?? words} ring="none" style={{ width: HIT, height: HIT, margin: (ROUND - HIT) / 2 - 4, alignSelf: beside ? 'center' : 'flex-start', alignItems: 'center', justifyContent: 'center' }}>
      {({ hovered, focused, named }) => (
        <>
          <View style={[{ width: ROUND, height: ROUND, borderRadius: ROUND / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: hovered ? softHover : soft }, line ? edge(line) : null, focused ? edge(c.focus, 3) : null]}>
            <Icon icon={ArrowUpRightIcon} weight="bold" directional size={15} color={c.ink} />
          </View>
          <Tooltip label={words} show={named} />
        </>
      )}
    </Target>
  );
}

/** Words with a small drawing beside them, or under them where the tile is narrow. */
export function WithDrawing({ drawing, width = 188, children }: { drawing: ReactNode; width?: number; children: ReactNode }) {
  const { scale } = useLook();
  const room = useTileRoom();
  const beside = room.width / scale >= width * 2;
  return (
    <View style={beside ? { flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 24, marginTop: 2 } : { gap: 16 }}>
      <View style={beside ? { flex: 1, minWidth: 0 } : null}>{children}</View>
      <View style={beside ? { width } : null}>{drawing}</View>
    </View>
  );
}

/** The width from which a tile's words and what there is to do about them stand beside each other: only one that has a row to itself is as wide. */
const SIDES = 620;
const SidesContext = createContext(false);

/** What there is to do stands beside its words here, and not under them. */
export const useBeside = () => useContext(SidesContext);

/**
 * What a tile says, and what there is to do about it under it. In a tile that has a row to itself they stand side by side, so
 * its end isn't empty and it is no taller than its words.
 */
export function Sides({ acts, shares = false, children }: SidesProps) {
  const { scale } = useLook();
  const beside = useTileRoom().width / scale >= SIDES;
  const half = beside ? { flex: 1, minWidth: 0 } : null;
  return (
    <SidesContext.Provider value={beside}>
      <View style={beside ? { flexDirection: 'row', alignItems: 'center', gap: 40, marginTop: 6 } : { flexGrow: 1 }}>
        <View style={half ?? (shares ? { flexGrow: 1, justifyContent: 'space-evenly' } : null)}>{children}</View>
        <View style={half ?? (shares ? null : { flexGrow: 1 })}>{acts}</View>
      </View>
    </SidesContext.Provider>
  );
}

/** What a tile says while it has nothing to show. It keeps its name and its place, so a page doesn't change its shape from day to day. */
export function None({ children }: { children: string }) {
  return (
    <Words tone="mute" style={{ marginTop: 6 }}>
      {children}
    </Words>
  );
}
