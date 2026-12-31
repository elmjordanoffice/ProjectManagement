import { formatDate, headlines } from '@almodeer/i18n';
import { FootLinks, PageHead, Tile, TilePage, useLook, useTilesInFrame, Words } from '../kit';
import { useCreateAccess } from '../newProject/data';
import { FirstContract } from '../newProject/FirstContract';
import { spoken } from './says';
import { useToCheckWay } from './toCheck';

/** Today for someone who is on no project yet: how the first one starts, for whoever may start it. */
export function NoProjects() {
  const { locale, m } = useLook();
  const creates = useCreateAccess().data?.canCreate === true;
  const toCheck = useToCheckWay();
  const now = new Date();
  useTilesInFrame({ name: m.nav.spaces.today });
  return (
    <TilePage head={<PageHead title={spoken(headlines.portfolio.none({ locale, today: now.toISOString().slice(0, 10) }))} line={formatDate(locale, now, 'full', 'local')} />}>
      {creates ? (
        <FirstContract />
      ) : (
        <Tile size="full">
          <Words>{m.overview.noProjectsBody}</Words>
        </Tile>
      )}
      {toCheck ? <FootLinks ways={[toCheck]} /> : null}
    </TilePage>
  );
}
