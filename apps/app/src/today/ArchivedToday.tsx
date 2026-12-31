import { headlines, partsWords } from '@almodeer/i18n';
import { useBenefitsDue } from '../benefits/data';
import { PageHead, Second, Tile, TileActs, TilePage, useLook, useTilesInFrame } from '../kit';
import { PAGE_HREF } from '../shell/navOrder';
import { useAsk } from '../shell/useAsk';
import { useSession } from '../state/session';
import { isAside } from './aside';
import { AsideTile } from './AsideParts';
import { DayProvider, useDayPage } from './day';
import { useDay, type Day } from './dayData';
import { Panels } from './Panels';
import { FootWays, NoDay, useOutWays } from './Parts';
import { spoken } from './says';
import { valueDue } from './sponsor/sponsor';

/**
 * Today on an archived project (docs/knowledge-and-archive.md section 3.1): it is read-only and nothing is prepared. Benefits
 * are measured after a project closes, so the values due from the reader are the one thing it may ask for.
 */
export function ArchivedToday({ projectId, on }: { projectId: string; on: string }) {
  const { m } = useLook();
  const { projects } = useSession();
  const read = useDay(projectId, { plan: false, matters: false });
  const due = useBenefitsDue(projectId);
  const project = projects.find((p) => p.id === projectId)!;
  if (!due.data) return <NoDay name={m.nav.spaces.today} read={due} />;
  const day: Day = { ...read, list: { project, role: project.myRole ?? 'observer', today: due.data.today, matters: due.data.lines.map(valueDue), later: [], comingUp: [], people: 0 } };
  return (
    <DayProvider key={projectId} day={day} asked={null}>
      <TheDay on={on} />
      <Panels />
    </DayProvider>
  );
}

function TheDay({ on }: { on: string }) {
  const { layout, locale, m } = useLook();
  const { go, me, say, today, visit } = useDayPage();
  useTilesInFrame({ name: m.nav.spaces.today });
  const date = say.day(today);
  const [first, ...more] = visit.shown.filter(isAside);
  const n = visit.open.length;
  // The reader's own private reviews stay theirs to read and delete (docs/foresight.md section 9.5).
  const foot = useOutWays();
  const archive = go({ href: PAGE_HREF.documents });
  return (
    <TilePage head={<PageHead on={today} title={n ? partsWords(locale).needs(n) : spoken(headlines.project.archived({ locale, today }, { on }))} line={n ? m.archive.archiving.onlyValues : layout === 'phone' ? date : say.under(say.greet(new Date().getHours(), me), date)} onAsk={useAsk()} />}>
      {first ? <AsideTile matter={first} lead size={more.length ? undefined : 'full'} /> : null}
      {more.map((matter, i) => (
        <AsideTile key={matter.key} matter={matter} size={i ? undefined : 'beside'} />
      ))}
      {first ? null : (
        <Tile size="full" name={m.archive.archiving.kept}>
          <TileActs>
            <Second {...archive}>{m.archive.archiving.readArchive}</Second>
          </TileActs>
        </Tile>
      )}
      <FootWays ways={[first ? { words: m.archive.archiving.readArchive, ...archive } : null, ...foot]} />
    </TilePage>
  );
}
