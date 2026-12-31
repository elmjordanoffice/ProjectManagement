import { Loading, NotLoaded } from '../parts/States';
import type { ComingProps } from './contract';
import { Tile } from './Tile';
import { PageHead, TilePage } from './TilePage';

const TILES = [
  { size: 'lead', height: 260 },
  { size: 'beside', height: 260 },
  { size: 'half', height: 140 },
  { size: 'half', height: 140 },
] as const satisfies NonNullable<ComingProps['tiles']>;

/** A page of tiles before what it shows has come, in the places its tiles will have, and when it couldn't come. */
export function Coming({ title, back, views, tiles = TILES, failed, onRetry }: ComingProps) {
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
        tiles.map(({ size, height }, i) => (
          <Tile key={i} size={size}>
            <Loading blocks={[{ kind: 'title' }, { kind: 'drawing', height }]} />
          </Tile>
        ))
      )}
    </TilePage>
  );
}
