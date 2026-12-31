import { formatDate, headlines } from '@almodeer/i18n';
import { FootLinks, Loading, PageHead, Tile, TilePage, useLook, useTilesInFrame, Words } from '../kit';
import { useCreateAccess } from '../newProject/data';
import { FirstContract } from '../newProject/FirstContract';
import { spoken } from './says';
import { useToCheckWay } from './toCheck';

/**
 * Today for someone who is on no project yet: how the first one starts, for whoever may start it. Its day is the server's, as is the one
 * its line of months begins on. Until the server has said it, the day's line and the tile keep their room.
 */
export function NoProjects() {
  const { locale, m } = useLook();
  const access = useCreateAccess();
  const today = access.data?.today;
  const toCheck = useToCheckWay();
  useTilesInFrame({ name: m.nav.spaces.today });
  return (
    <TilePage head={<PageHead title={spoken(headlines.portfolio.none({ locale, today: today ?? '' }))} line={today ? formatDate(locale, today, 'full') : undefined} awaits={access.isPending} />}>
      {access.isPending ? (
        <Tile size="full">
          <Loading blocks={[{ kind: 'title' }, { kind: 'drawing', height: 264 }]} />
        </Tile>
      ) : access.data?.canCreate ? (
        <FirstContract />
      ) : (
        <Tile size="full">
          <Words>{m.overview.noProjectsBody}</Words>
        </Tile>
      )}
      {toCheck && !access.isPending ? <FootLinks ways={[toCheck]} /> : null}
    </TilePage>
  );
}
