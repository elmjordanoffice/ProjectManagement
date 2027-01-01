import type { ReactNode } from 'react';
import { View } from 'react-native';
import { partsWords } from '@almodeer/i18n';
import { useLook } from '../look';
import { PageGround } from '../PageGround';
import { Loading, NotLoaded } from '../parts/States';
import type { ComingProps, ComingTile, Shape } from './contract';
import { Tile, TileGrid } from './Tile';
import { AsTiles, PageHead, TilePage, useHeadRoom } from './TilePage';

const SHAPES: Record<Shape, readonly ComingTile[]> = {
  lead: [
    { size: 'lead', height: 220, dark: true },
    { size: 'beside', height: 220 },
    { size: 'half', height: 120 },
    { size: 'half', height: 120 },
  ],
  home: [
    { size: 'full', height: 260, dark: true },
    { size: 'half', height: 120 },
    { size: 'half', height: 120 },
  ],
  plain: [{ size: 'full', height: 380 }],
};

/** Tiles in the places a page's own will have. `named`: what they stand in says already that it is loading. */
function Tiles({ of, named }: { of: Shape | readonly ComingTile[]; named?: true }) {
  return (typeof of === 'string' ? SHAPES[of] : of).map(({ size, height, dark }, i) => (
    <Tile key={i} size={size} tone={dark ? 'lead' : undefined}>
      <Loading blocks={[{ kind: 'title' }, { kind: 'drawing', height }]} named={named} />
    </Tile>
  ));
}

/** A page of tiles before what it shows has come, in the places its tiles will have, and when it couldn't come. */
export function Coming({ title, back, views, tiles = 'lead', failed, onRetry }: ComingProps) {
  return (
    <TilePage
      head={
        <>
          <PageHead back={back} title={title} awaits={!failed} />
          {views}
        </>
      }
    >
      {failed ? (
        <Tile size="full">
          <NotLoaded error={failed} onRetry={onRetry} />
        </Tile>
      ) : (
        <Tiles of={tiles} />
      )}
    </TilePage>
  );
}

/** A page that nothing is known of yet but how it begins: where its line will stand, or what there is to say of the wait, and its first tiles, on the ground every page has. `above`: the room a bar takes over it. */
export function PageShape({ of, above, children }: { of: Shape; above: number; children?: ReactNode }) {
  const { locale } = useLook();
  const { over, sides, under } = useHeadRoom();
  return (
    <PageGround>
      <View style={{ flex: 1, paddingTop: above, overflow: 'hidden' }}>
        <AsTiles>
          <View style={{ paddingTop: over, paddingHorizontal: sides, paddingBottom: under }}>{children ?? <Loading blocks={[{ kind: 'large' }]} named />}</View>
          <View role="progressbar" accessible aria-label={partsWords(locale).loading}>
            <TileGrid>
              <Tiles of={of} named />
            </TileGrid>
          </View>
        </AsTiles>
      </View>
    </PageGround>
  );
}
