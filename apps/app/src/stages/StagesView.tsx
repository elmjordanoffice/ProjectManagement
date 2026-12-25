/**
 * Stages (docs/ui/pages/roles.md section 15) as a page of tiles: the first thing still open in the stage the project is in,
 * the way from start to close with every check on it, and the rest of the stage's checks. Another stage's checks are a page
 * of their own behind its name. A manager sets the stage, so it is said as the management stage, and beside it stands how
 * much of the work has begun, which nothing here changes. Whoever isn't given the checks has the path alone.
 */
import { interpolate, managementStage, stagesHeadline, stageStands, stagesPageWords } from '@almodeer/i18n';
import { FootLinks, GroupHeading, NotLoaded, PageHead, Tile, TilePage, useLook, useTilesInFrame } from '../kit';
import { BackTo } from '../kit/parts/BackTo';
import { useSaid } from '../registers/useSaid';
import { CheckList } from './CheckList';
import { countOf, firstOpen, itemsOf } from './compose';
import type { CheckOpen, Shown, StagesActs, StagesSeen } from './contract';
import { LeadCheck, LeadOn } from './Lead';
import { PathTile } from './PathTile';
import { NextTile, useOnward } from './Onward';

export const HOME = '/report/stages';
const pageOf = (stage: Shown) => `${HOME}?stage=${stage}`;

export interface StagesViewProps {
  seen: StagesSeen;
  acts: StagesActs;
  /** The stage its link names. */
  shows?: Shown | undefined;
  /** A check that stands open when the page comes. */
  opens?: CheckOpen | undefined;
}

export function StagesView({ seen, acts, shows, opens }: StagesViewProps) {
  const { locale, m } = useLook();
  const w = stagesPageWords(locale);
  const name = m.stagesPage.title;
  const { checks, stage } = seen;
  const known = checks === 'unread' ? null : checks;
  const shown = (known && shows) || stage;
  const here = shown === stage;
  const home = { words: name, href: HOME };
  useTilesInFrame({ name: here ? name : interpolate(w.page, { stage: m.stages[shown] }), back: here ? { words: m.nav.spaces.report, href: '/report' } : home });
  const { tell, said } = useSaid('stage-moved', acts.did);
  const onward = useOnward({ seen, shown, acts, said, onMoved: (to, back) => tell(interpolate(w.moved, { stage: m.stages[to] }), back) });
  const at = { locale, today: seen.today };
  if (!known)
    return (
      <TilePage head={<PageHead title={stagesHeadline(at, stage, null).lines.join(' ')} line={`${name}. ${w.aims[stage]}`} />}>
        {checks === 'unread' ? (
          <Tile size="full">
            <NotLoaded error={null} onRetry={acts.retry} />
          </Tile>
        ) : null}
        <PathTile seen={seen} checks={null} pageOf={pageOf} />
      </TilePage>
    );
  // The management stage's name stands under it, or over it on another stage's page, and once is enough.
  const says = stageStands(at, shown, countOf(itemsOf(known, shown)));
  const list = { seen, checks: known, shown, acts, opens };
  if (!here)
    return (
      <TilePage head={<PageHead back={<BackTo {...home} />} title={m.stages[shown]} stands={says} line={managementStage(locale, stage)} />}>
        <CheckList key={shown} {...list} onward={onward} />
      </TilePage>
    );
  const lead = known.canMark && !seen.archivedOn ? firstOpen(itemsOf(known, shown)) : null;
  const first = lead || onward.main;
  return (
    <TilePage head={<PageHead title={says} line={`${name}. ${managementStage(locale, stage)}`} />}>
      {lead ? <LeadCheck key={lead.key} {...list} item={lead} size={onward.next ? 'lead' : 'full'} /> : onward.main ? <LeadOn onward={onward} /> : null}
      {onward.next ? <NextTile of={onward} /> : null}
      {first ? <GroupHeading>{w.path.label}</GroupHeading> : null}
      <PathTile seen={seen} checks={known} pageOf={pageOf} begun={onward.next ? 0 : onward.begun} />
      <GroupHeading>{lead ? interpolate(w.rest, { stage: m.stages[shown] }) : m.stages[shown]}</GroupHeading>
      <CheckList key={shown} {...list} but={lead?.key} />
      {seen.archivedOn && known.canMark ? <FootLinks ways={[{ words: m.archive.check.title, href: `${HOME}/archive` }]} /> : null}
    </TilePage>
  );
}
