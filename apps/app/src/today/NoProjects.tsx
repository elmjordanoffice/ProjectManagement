import { formatDate, headlines } from '@almodeer/i18n';
import { Go, LeadFoot, LeadLine, PageHead, Tile, TilePage, useLook, useTilesInFrame, Words } from '../kit';
import { useCreateAccess } from '../newProject/data';
import { NEW_PROJECT } from '../shell/navOrder';
import { spoken } from './says';

/** Today for someone who is on no project yet: how the first one starts, for whoever may start it. */
export function NoProjects() {
  const { layout, locale, m } = useLook();
  const creates = useCreateAccess().data?.canCreate === true;
  const now = new Date();
  const { title, noProjectsBody } = m.projects.newProject;
  useTilesInFrame({ name: m.nav.spaces.today });
  return (
    <TilePage head={<PageHead title={spoken(headlines.portfolio.none({ locale, today: now.toISOString().slice(0, 10) }))} line={formatDate(locale, now, 'full', 'local')} />}>
      {creates ? (
        <Tile tone="lead" size="full">
          <LeadLine words={noProjectsBody} />
          <LeadFoot>
            <Go arrow wide={layout === 'phone'} href={NEW_PROJECT}>
              {title}
            </Go>
          </LeadFoot>
        </Tile>
      ) : (
        <Tile size="full">
          <Words>{m.overview.noProjectsBody}</Words>
        </Tile>
      )}
    </TilePage>
  );
}
