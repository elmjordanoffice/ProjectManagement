/**
 * The sponsor's home at /sponsor, which takes the place of their Today and keeps Today's name, and
 * Report → What the sponsor sees, the managers' preview of it (docs/reports-and-sponsor.md sections 3,
 * 11.4 and 11.6). A sponsor of two or more projects opens on all of them; a project opens on its own home.
 */
import { useEffect } from 'react';
import { Redirect, type Href } from 'expo-router';
import { sponsorDayWords } from '@almodeer/i18n';
import { useSession } from '../state/session';
import { BackTo, Go, LeadFoot, LeadLine, PageHead, Tile, TilePage, useLook, useTilesInFrame } from '../kit';
import { ALL_TODAY, landingFor, PAGE_HREF, SPACE_HOME } from '../shell/navOrder';
import { useManages, useSponsorChoice, useSponsorHome } from './data';
import { AllDay } from '../today/all/AllDay';
import { SponsorPreview, SponsorToday } from '../today/sponsor/SponsorToday';

/** /sponsor: the sponsor's home on one project, or Today over all of theirs. */
export function SponsorScreen() {
  const { held, project, projectRole, setProject } = useSession();
  const { sponsor, chosen } = useSponsorChoice();
  // The project opened becomes the current one, so Plan, Run and Report show it too; this page stays open.
  useEffect(() => {
    if (chosen && project?.id !== chosen) setProject(chosen, { stay: true });
  }, [chosen, project?.id, setProject]);
  if (!sponsor && !chosen) return <Redirect href={landingFor(projectRole) as Href} />;
  // The page reads the project that is open, so it waits for the one its link names to be that.
  if (chosen) return project?.id === chosen ? <SponsorToday projectId={chosen} /> : null;
  return held.sponsorOnly ? <AllDay /> : <Redirect href={ALL_TODAY as Href} />;
}

/** Report → What the sponsor sees, for the managers: the sponsor's page as the sponsor reads it, and a place for the note beside the status. */
export function SponsorPreviewScreen() {
  const { m } = useLook();
  const { project } = useSession();
  const manages = useManages();
  const home = useSponsorHome(manages ? (project?.id ?? null) : null);
  if (!manages || !project) return <Redirect href={'/report' as Href} />;
  if (home.data && !home.data.sponsorName) return <NoSponsor name={m.sponsor.report.pages.sponsorView} />;
  return <SponsorPreview projectId={project.id} />;
}

/** Nobody is the sponsor yet, so there is no view of theirs to show. */
function NoSponsor({ name }: { name: string }) {
  const { layout, locale, m } = useLook();
  const back = { words: m.nav.spaces.report, href: SPACE_HOME.report! };
  const w = sponsorDayWords(locale, '').preview;
  useTilesInFrame({ name, back });
  return (
    <TilePage head={<PageHead title={name} back={<BackTo {...back} />} />}>
      <Tile tone="lead" size="full">
        <LeadLine words={w.none} />
        <LeadFoot>
          <Go arrow wide={layout === 'phone'} href={PAGE_HREF.team}>
            {w.invite}
          </Go>
        </LeadFoot>
      </Tile>
    </TilePage>
  );
}
