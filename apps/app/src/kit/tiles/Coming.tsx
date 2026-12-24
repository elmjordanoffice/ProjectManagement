import type { ReactNode } from 'react';
import { Loading, NotLoaded } from '../parts/States';
import type { ComingProps } from './contract';
import { Tile } from './Tile';
import { PageHead, TilePage } from './TilePage';

/** A page of tiles before what it shows has come, in the places its tiles will have, and when it couldn't come. */
export function Coming({ title, back, views, failed, onRetry }: ComingProps) {
  const waits = (height: number): ReactNode => <Loading blocks={[{ kind: 'title' }, { kind: 'drawing', height }]} />;
  return (
    <TilePage head={
        <>
          <PageHead back={back} title={title} />
          {views}
        </>
      }>
      {failed ? (
        <Tile size="full">
          <NotLoaded error={failed} onRetry={onRetry} />
        </Tile>
      ) : (
        <>
          <Tile size="lead">{waits(260)}</Tile>
          <Tile size="beside">{waits(260)}</Tile>
          <Tile>{waits(140)}</Tile>
          <Tile>{waits(140)}</Tile>
        </>
      )}
    </TilePage>
  );
}
