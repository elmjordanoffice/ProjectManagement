/**
 * Projects, the portfolio (docs/ui/pages/roles.md section 5), as a page of tiles for the organisation's owners, admins and
 * portfolio leads: the project that needs attention most, with what is late over all of them, then where each project is
 * heading on one calendar, then what stands open. Which projects are shown is in the page's address. Counts only: nobody is
 * named here, and no amount of money stands here.
 */
import { useState, type ReactNode } from 'react';
import { interpolate, joinList, portfolioPageWords } from '@almodeer/i18n';
import { Finishes } from '../drawings';
import { Act, FootLinks, Go, GroupHeading, PageHead, Tile, TileActs, TilePage, useLook, useTilesInFrame } from '../kit';
import { NEW_PROJECT } from '../shell/navOrder';
import { EndsList } from '../today/Ends';
import { endOf, lateWork, needsAttention, openThings, portfolioHeadline } from './compose';
import type { PortfolioFilters, PortfolioList } from './data';
import { filteredBy, filterGroups } from './filters';
import { OPEN, projectHref } from './hrefs';
import { ProjectLead, ProjectNeeds } from './Needs';
import { DecisionsTile, LateTile, RisksTile, Says } from './Open';
import { Which, type WhichActs } from './Which';
import { workedOutOn } from './workedOut';

export interface PortfolioActs extends WhichActs {
  /** Starts a new project; none for someone who may not. */
  creates: boolean;
  /** Theirs to name: nobody has said yet which company it is. */
  unnamed: boolean;
  onExport: () => void;
  onAgain: () => void;
}

export interface PortfolioViewProps {
  list: PortfolioList;
  filters: PortfolioFilters;
  /** Another choice of projects is still being read. */
  reading?: boolean;
  acts: PortfolioActs;
  /** What stands open when the page comes. */
  opens?: { filter?: boolean; list?: boolean };
}

/** This many projects stand under the two at the head; the rest are in the drawing, which has them all. */
const MORE = 3;

export function PortfolioView({ list, filters, reading = false, acts, opens = {} }: PortfolioViewProps) {
  const { locale, layout } = useLook();
  const { today, rows, total } = list;
  const w = portfolioPageWords(locale);
  const at = { locale, today };
  useTilesInFrame({ name: w.title });
  const phone = layout === 'phone';
  const groups = filterGroups(locale, list.options, filters);
  const views = <Which {...{ filters, acts }} view="current" groups={groups} shown={reading ? null : rows.length} total={total} open={opens.filter} />;
  const [first, second, ...others] = rows.filter((row) => needsAttention(row, today));
  const more = others.slice(0, MORE);
  const late = lateWork(rows);
  const { decisions, risks } = openThings(rows);
  const see = { href: OPEN, words: w.open.see };
  const beside = !!first && !second;
  const size = beside ? 'half' : 'third';
  return (
    <TilePage
      head={
        <>
          <PageHead title={rows.length ? portfolioHeadline(at, rows).lines.join(' ') : w.filter.none} line={w.counted} end={acts.creates && !phone ? <Act href={NEW_PROJECT}>{w.newProject}</Act> : undefined} />
          {views}
        </>
      }
    >
      {rows.length === 0 ? (
        <Tile size="full">
          <Says>{interpolate(w.filter.on, { by: joinList(locale, filteredBy(groups, filters)) })}</Says>
          <TileActs>
            <Go onPress={acts.onAll}>{w.filter.all}</Go>
          </TileActs>
        </Tile>
      ) : (
        <>
          {first ? <ProjectLead row={first} today={today} size="lead" told={beside && late.late > 0 && lateWork([first]).late === late.late} /> : null}
          {second ? <ProjectNeeds row={second} today={today} size="beside" tinted /> : null}
          {beside ? <LateTile of={late} size="beside" open={see} /> : null}
          {more.map((row) => (
            <ProjectNeeds key={row.id} row={row} today={today} size={more.length === 1 ? 'full' : more.length === 2 ? 'half' : 'third'} />
          ))}
          {first ? <GroupHeading>{w.stands}</GroupHeading> : null}
          <EndsTile {...{ list, acts }} opened={opens.list} />
          <GroupHeading>{w.open.title}</GroupHeading>
          {beside ? null : <LateTile of={late} size={size} open={see} />}
          <DecisionsTile of={decisions} size={size} open={see} />
          <RisksTile of={risks} size={size} open={see} />
        </>
      )}
      <FootLinks
        ways={[...(phone && acts.creates ? [{ words: w.newProject, href: NEW_PROJECT }] : []), { words: w.export, onPress: acts.onExport }]}
        note={workedOutOn(locale, rows)}
      />
    </TilePage>
  );
}

/** Where each project is heading, on one calendar, the worst first. */
function EndsTile({ list: { rows, today }, acts, opened = false }: { list: PortfolioList; acts: PortfolioActs; opened?: boolean }): ReactNode {
  const { locale } = useLook();
  const { ends } = portfolioPageWords(locale);
  const [listed, setListed] = useState(opened);
  const title = rows.length === 1 ? ends.one : ends.title;
  const of = rows.map((row) => endOf(locale, today, row, { open: { href: projectHref(row.id) }, onAgain: acts.onAgain, note: row.client }));
  return (
    <Tile size="full" name={title}>
      <Finishes today={today} label={rows.length === 1 ? ends.oneSaid : ends.said} projects={of} onList={() => setListed(true)} />
      <EndsList of={of} today={today} title={title} open={listed} onClose={() => setListed(false)} />
    </Tile>
  );
}
