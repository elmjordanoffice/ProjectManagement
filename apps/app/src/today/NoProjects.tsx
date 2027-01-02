import { formatDate, headlines } from '@almodeer/i18n';
import { FootLinks, Loading, PageHead, Tile, TilePage, useLook, useInFrame, Words } from '../kit';
import { useCreateAccess } from '../newProject/data';
import { FirstContract, useBegunHere } from '../newProject/FirstContract';
import { spoken } from './says';
import { useToCheckWay } from './toCheck';

/**
 * Today for someone who is on no project yet: how the first one starts, for whoever may start it. Its day is the one
 * its line of months begins on. Until it is known, the day's line and the tile keep their room.
 */
export function NoProjects() {
  const { locale, m } = useLook();
  const access = useCreateAccess();
  const today = access.data?.today;
  const { begun } = useBegunHere();
  const toCheck = useToCheckWay();
  useInFrame({ name: m.nav.spaces.today });
  return (
    <TilePage head={<PageHead title={spoken(headlines.portfolio[begun && access.data?.canCreate ? 'begun' : 'none']({ locale, today: today ?? '' }))} line={today ? formatDate(locale, today, 'full') : undefined} awaits={access.isPending} />}>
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
