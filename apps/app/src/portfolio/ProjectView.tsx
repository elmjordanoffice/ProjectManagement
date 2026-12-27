/**
 * One project in the portfolio (docs/ui/pages/roles.md section 6), as a page of tiles for the organisation's owners, admins
 * and portfolio leads. It is read only: how the project stands, in dates, counts and three sums. The one person it names is
 * the project manager, as who to ask. The budget itself isn't theirs to read, and the forecast says so (decision E126).
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import {
  budgetAmounts,
  closureLines,
  currencyName,
  formatNumber,
  interpolate,
  isolateName,
  landsWords,
  pluralise,
  portfolioBenefitsLine,
  portfolioPageWords,
  registerLines,
  updatedLine,
  withCurrency,
  type BenefitStateForWords,
} from '@almodeer/i18n';
import { Finishes } from '../drawings';
import { CountStones, Figure, FootLinks, Go, GroupHeading, LeadFoot, LeadLine, PageHead, Second, Tile, TileActs, TilePage, useLook, useTilesInFrame, Words, type PartState, type Person } from '../kit';
import { BackTo } from '../kit/parts/BackTo';
import { initialsOf } from '../ui/initials';
import { EndsList } from '../today/Ends';
import { daysLate, daysPast, endOf, endsTitle, lateWork, needsAttention, openThings, projectHeadline } from './compose';
import type { PortfolioProject } from './data';
import { PROJECTS } from './hrefs';
import { standsNow } from './Needs';
import { DecisionsTile, LateTile, Says } from './Open';
import { workedOutOn } from './workedOut';

export interface ProjectViewProps {
  data: PortfolioProject;
  /** Opens the project itself; none for someone who isn't on it. */
  onOpen: (() => void) | null;
  onAgain: () => void;
}

export function ProjectView({ data, onOpen, onAgain }: ProjectViewProps) {
  const { locale } = useLook();
  const { row, today, manager, budget } = data;
  const w = portfolioPageWords(locale);
  const back = { words: w.title, href: PROJECTS };
  useTilesInFrame({ name: row.name, back });
  const { counts } = row;
  const attention = needsAttention(row, today);
  const closing = !!counts && (row.stage === 'closing' || counts.packsSent > 0);
  const late = counts ? <LateTile one of={lateWork([row])} size={attention ? 'beside' : 'half'} /> : null;
  const tiles: ReactNode[] = [
    counts && !attention ? <Money key="money" budget={budget} /> : null,
    counts ? <Registers key="registers" counts={counts} /> : null,
    counts ? <DecisionsTile key="decisions" of={{ ...openThings([row]).decisions, in: [] }} size="half" /> : null,
    <Benefits key="benefits" of={row.benefits} />,
    closing ? <Closure key="closure" counts={counts} /> : null,
    attention ? null : <Ask key="ask" {...{ manager, onOpen }} />,
  ].filter(Boolean);
  return (
    <TilePage head={<PageHead back={<BackTo {...back} />} title={row.name} record stands={projectHeadline({ locale, today }, row).lines.join(' ')} line={row.client ? interpolate(w.one.for, { client: isolateName(locale, row.client) }) : undefined} />}>
      {attention ? <Lead {...{ row, today, manager, onOpen }} /> : null}
      {attention ? late : null}
      {attention ? <GroupHeading>{w.one.stands}</GroupHeading> : null}
      {row.figuresFailed ? (
        <Tile size="full" name={w.ends.one}>
          <View role="alert">
            <Says>{w.one.failed}</Says>
          </View>
          <TileActs>
            <Second onPress={onAgain}>{landsWords(locale, today).again}</Second>
          </TileActs>
        </Tile>
      ) : (
        <When {...{ data, onAgain }} told={attention} />
      )}
      {attention ? null : late}
      {counts ? <Stage row={row} counts={counts} /> : null}
      {counts && attention ? <Money budget={budget} /> : null}
      <GroupHeading>{w.one.rest}</GroupHeading>
      {tiles}
      <FootLinks
        ways={[]}
        note={[row.updated ? updatedLine(locale, row.updated.at, row.timeZone, row.updated.on) : null, workedOutOn(locale, [row])?.replace(/\.$/, '')].filter(Boolean).join(' · ')}
      />
    </TilePage>
  );
}

const personOf = (name: string): Person => ({ name, initials: initialsOf(name), side: 'us' });

type Row = PortfolioProject['row'];
type Counts = NonNullable<Row['counts']>;

/** What is wrong, and who to ask about it. */
function Lead({ row, today, manager, onOpen }: Pick<ProjectViewProps, 'onOpen'> & Pick<PortfolioProject, 'row' | 'today' | 'manager'>) {
  const { locale } = useLook();
  const { ends, needs, one } = portfolioPageWords(locale);
  const { ask } = one;
  return (
    <Tile tone="lead" size="lead" name={daysPast(row, today) || daysLate(row) ? ends.one : undefined}>
      <LeadLine {...standsNow(locale, today, row).says} />
      <LeadFoot behind={{ people: manager ? [personOf(manager)] : [], words: row.needsManager ? needs.noManagerWhy : manager ? interpolate(ask.manager, { name: isolateName(locale, manager) }) : ask.none }}>
        {onOpen ? (
          <Go arrow onPress={onOpen}>
            {ask.open}
          </Go>
        ) : null}
      </LeadFoot>
    </Tile>
  );
}

/** Where it is heading, by itself on the calendar the portfolio draws. */
function When({ data: { row, today }, onAgain, told }: Pick<ProjectViewProps, 'data' | 'onAgain'> & { /** The tile over it already says what is wrong. */ told: boolean }) {
  const { locale } = useLook();
  const { ends } = portfolioPageWords(locale);
  const title = endsTitle(locale, [row]);
  const [listed, setListed] = useState(false);
  const list = () => setListed(true);
  const of = [endOf(locale, today, row, { open: { onPress: list }, onAgain })];
  return (
    <Tile size="full" name={told ? ends.drawn : title}>
      <Finishes today={today} label={ends.oneSaid} projects={of} alone={told ? 'told' : true} onList={list} />
      <EndsList of={of} today={today} title={title} open={listed} onClose={() => setListed(false)} />
    </Tile>
  );
}

/** The stage the project manager has it in, and how much of what that stage asks for is ready. */
function Stage({ row, counts: { readyNow, readyTotal } }: { row: Row; counts: Counts }) {
  const { locale, m } = useLook();
  const w = portfolioPageWords(locale).one.stage;
  return (
    <Tile name={w.name}>
      <Says>{m.stages[row.stage]}</Says>
      {readyTotal ? (
        <CountStones
          tells
          none=""
          said={pluralise(locale, w.ready, readyTotal, { ready: formatNumber(locale, readyNow) })}
          parts={[
            { is: 'done', count: readyNow },
            { is: 'due', count: readyTotal - readyNow },
          ]}
        />
      ) : null}
    </Tile>
  );
}

/** A forecast is no nearer than a whole riyal. */
const toWhole = (minor: bigint, digits: number) => {
  const unit = 10n ** BigInt(digits);
  return ((minor + unit / 2n) / unit) * unit;
};

/** What is spent, what the work done for it is worth, and where the cost ends if the rest goes as it has. */
function Money({ budget }: Pick<PortfolioProject, 'budget'>) {
  const { locale } = useLook();
  const w = portfolioPageWords(locale).one.money;
  if (!budget) {
    return (
      <Tile name={w.name}>
        <Says>{w.none}</Says>
      </Tile>
    );
  }
  const { spentMinor, workDoneMinor, forecastMinor, currency, digits } = budget;
  const sum = budgetAmounts(locale, digits, [spentMinor, workDoneMinor]);
  const inFull = (minor: bigint) => withCurrency(locale, sum(minor), currency);
  return (
    <Tile name={w.name}>
      <Figure size="sum" value={sum(spentMinor)} unit={currencyName(locale, currency, sum(spentMinor))} />
      <Words as="note" weight="600" style={{ marginTop: 6 }}>
        {w.spent}
      </Words>
      <View style={{ gap: 6, marginTop: 12 }}>
        <Words as="note">{interpolate(w.worth, { sum: inFull(workDoneMinor) })}</Words>
        <Words as="note">{forecastMinor === null ? w.early : interpolate(w.forecast, { sum: inFull(toWhole(forecastMinor, digits)) })}</Words>
        <Words as="note" tone="mute">
          {w.without}
        </Words>
      </View>
    </Tile>
  );
}

/** Each kind of entry, with how many are open and how many of those are past their day. */
function Registers({ counts }: { counts: Counts }) {
  const { locale } = useLook();
  const w = portfolioPageWords(locale).one.registers;
  const lines = registerLines(locale, counts);
  return (
    <Tile name={w.name}>
      {lines ? <Pairs of={lines.map(({ label, text }) => [label, text])} /> : <Says>{w.none}</Says>}
    </Tile>
  );
}

const STATES: Record<BenefitStateForWords, PartState> = { realised: 'done', met: 'done', short: 'risk', missed: 'late', awaited: 'risk', not_realised: 'late', too_early: 'due', no_value: 'due', not_started: 'due', stopped: 'due' };

/** Its benefits by how they came out. Which they are is for the project to say. */
function Benefits({ of }: { of: Row['benefits'] }) {
  const { locale, m } = useLook();
  const said = portfolioBenefitsLine(locale, of);
  const total = (is: PartState) => of.reduce((sum, { key, count }) => sum + (STATES[key] === is ? count : 0), 0);
  return (
    <Tile name={m.portfolio.project.benefits.title}>
      {of.length ? <CountStones tells none="" said={said} parts={(['late', 'risk', 'done', 'due'] as const).map((is) => ({ is, count: total(is) }))} /> : <Says>{said.replace(/\.$/, '')}</Says>}
    </Tile>
  );
}

/** The work of closing it, and the packs that were sent. */
function Closure({ counts }: { counts: Counts }) {
  const { locale, m } = useLook();
  const w = m.portfolio.project.closure;
  const { work, packs } = closureLines(locale, counts);
  return (
    <Tile name={w.title}>
      <Pairs of={[...(work ? [[w.work, work] as const] : []), [w.packs, packs]]} />
    </Tile>
  );
}

/** Names with what is said of each at the other end, on one line while there is room. */
function Pairs({ of }: { of: readonly (readonly [name: string, said: string])[] }) {
  return (
    <View style={{ gap: 12, marginTop: 12 }}>
      {of.map(([name, said]) => (
        <View key={name} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 16 }}>
          <Words as="note" weight="600">
            {name}
          </Words>
          <Words as="note" tone="mute" align="end" style={{ flexShrink: 1, marginStart: 'auto' }}>
            {said}
          </Words>
        </View>
      ))}
    </View>
  );
}

/** The project manager, while nothing on the page asks for them. */
function Ask({ manager, onOpen }: Pick<ProjectViewProps, 'onOpen'> & Pick<PortfolioProject, 'manager'>) {
  const { locale } = useLook();
  const { ask } = portfolioPageWords(locale).one;
  return (
    <Tile name={ask.name} who={manager ? personOf(manager) : undefined}>
      <Says>{manager ? interpolate(ask.manager, { name: isolateName(locale, manager) }) : ask.none}</Says>
      {onOpen ? (
        <TileActs>
          <Second onPress={onOpen}>{ask.open}</Second>
        </TileActs>
      ) : null}
    </Tile>
  );
}
