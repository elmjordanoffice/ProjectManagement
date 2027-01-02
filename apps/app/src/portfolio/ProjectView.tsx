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
} from '@almodeer/i18n';
import type { TileSize } from '@almodeer/tokens';
import { Finishes } from '../drawings';
import { CountStones, Figure, FootLinks, Go, GroupHeading, LeadFoot, LeadLine, PageHead, Second, Tile, TileActs, TilePage, useLook, useInFrame, Words, type Person, type Way } from '../kit';
import { BackTo } from '../kit/parts/BackTo';
import { initialsOf } from '../ui/initials';
import { EndsList } from '../today/Ends';
import { benefitStones, daysLate, daysPast, endOf, endsTitle, insteadOf, lateWork, needsAttention, openThings, projectHeadline } from './compose';
import type { PortfolioProject } from './data';
import { PROJECTS } from './hrefs';
import { standsNow } from './Needs';
import { DecisionsTile, LateTile, Says } from './Open';
import { workedOutOn } from './workedOut';

export interface ProjectViewProps {
  data: PortfolioProject;
  /** Opens the project itself; none for someone who isn't on it. */
  onOpen: (() => void) | null;
  /** Goes into one of its registers; none for someone who doesn't read them all, and would be refused there. */
  onEnter: (() => void) | null;
  onAgain: () => void;
}

export function ProjectView({ data, onOpen, onEnter, onAgain }: ProjectViewProps) {
  const { locale, m } = useLook();
  const { row, today, manager, budget } = data;
  const w = portfolioPageWords(locale);
  const back = { words: w.title, href: PROJECTS };
  useInFrame({ name: row.name, back });
  const { counts } = row;
  const attention = needsAttention(row, today);
  const closing = !!counts && (row.stage === 'closing' || counts.packsSent > 0);
  const work = lateWork([row]);
  // A project with no commitment has nothing to stand beside what is wrong with it.
  const beside = attention && !!counts && work.open + work.done > 0;
  const late = counts ? <LateTile key="late" one over={row.doneOn !== null} of={work} size={beside ? 'beside' : 'half'} /> : null;
  const into = (page: string, name: string): Way | undefined => (onEnter ? { href: page, before: onEnter, words: name } : undefined);
  const decisions = openThings([row]).decisions;
  // What nothing is recorded of needs no tile of its own: they stand together, once there is more than one.
  const empty: (readonly [string, string])[] = [
    ...(counts && !attention && !budget ? [[w.one.money.name, w.one.money.none] as const] : []),
    ...(counts && !registerLines(locale, counts) ? [[w.one.registers.name, w.one.registers.none] as const] : []),
    ...(counts && !decisions.open ? [[w.open.decisions.name, w.open.decisions.none] as const] : []),
    ...(row.benefits.length ? [] : [[m.portfolio.project.benefits.title, portfolioBenefitsLine(locale, []).replace(/\.$/, '')] as const]),
  ];
  const together = empty.length > 1;
  const shows = (name: string) => !together || !empty.some(([of]) => of === name);
  const tiles: ReactNode[] = [
    counts && attention && !beside ? late : null,
    counts && !attention && shows(w.one.money.name) ? <Money key="money" budget={budget} /> : null,
    counts && shows(w.one.registers.name) ? <Registers key="registers" counts={counts} open={into('/plan/risks', w.one.registers.open)} /> : null,
    counts && shows(w.open.decisions.name) ? <DecisionsTile key="decisions" of={{ ...decisions, in: [] }} size="half" open={into('/run/decisions', w.one.decisions)} /> : null,
    shows(m.portfolio.project.benefits.title) ? <Benefits key="benefits" of={row.benefits} /> : null,
    together ? (
      <Tile key="empty" name={w.one.nothing}>
        <Pairs of={empty} />
      </Tile>
    ) : null,
    closing ? <Closure key="closure" counts={counts} /> : null,
    attention ? null : <Ask key="ask" {...{ manager, onOpen }} />,
  ].filter(Boolean);
  return (
    <TilePage head={<PageHead back={<BackTo {...back} />} title={row.name} record stands={row.doneOn ? undefined : projectHeadline({ locale, today }, row).lines.join(' ')} line={row.client ? interpolate(w.one.for, { client: isolateName(locale, row.client) }) : undefined} />}>
      {attention ? <Lead {...{ row, today, manager, onOpen }} size={beside ? 'lead' : 'full'} /> : null}
      {beside ? late : null}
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
      {counts ? <Stage row={row} counts={counts} closing={closing} /> : null}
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
function Lead({ row, today, manager, onOpen, size }: Pick<ProjectViewProps, 'onOpen'> & Pick<PortfolioProject, 'row' | 'today' | 'manager'> & { size: TileSize }) {
  const { locale } = useLook();
  const { ends, needs, one } = portfolioPageWords(locale);
  const { ask } = one;
  return (
    <Tile tone="lead" size={size} name={daysPast(row, today) || daysLate(row) ? ends.one : undefined} under={insteadOf({ locale, today }, row) ?? undefined}>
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

/** The stage the project manager has it in, and how much of what the next one asks for is ready. While it closes that is the work of closing it, which has a tile of its own. */
function Stage({ row, counts: { readyNow, readyTotal }, closing }: { row: Row; counts: Counts; closing: boolean }) {
  const { locale, m } = useLook();
  const w = portfolioPageWords(locale).one.stage;
  return (
    <Tile name={w.name}>
      <Says>{m.stages[row.stage]}</Says>
      {readyTotal && !(closing && row.stage === 'closing') ? (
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
      <Pairs
        of={[
          [w.worth, inFull(workDoneMinor)],
          [w.ends, forecastMinor === null ? w.early : inFull(toWhole(forecastMinor, digits))],
        ]}
      />
      {forecastMinor === null ? null : (
        <Words as="note" tone="mute" style={{ marginTop: 12 }}>
          {w.rests}
        </Words>
      )}
    </Tile>
  );
}

/** Each kind of entry, with how many are open and how many of those are past their day. */
function Registers({ counts, open }: { counts: Counts; open?: Way }) {
  const { locale } = useLook();
  const w = portfolioPageWords(locale).one.registers;
  const lines = registerLines(locale, counts);
  return (
    <Tile name={w.name} open={open}>
      {lines ? <Pairs of={lines.map(({ label, text }) => [label, text])} /> : <Says>{w.none}</Says>}
    </Tile>
  );
}

/** Its benefits by how they came out. Which they are is for the project to say. */
function Benefits({ of }: { of: Row['benefits'] }) {
  const { locale, m } = useLook();
  const said = portfolioBenefitsLine(locale, of);
  return (
    <Tile name={m.portfolio.project.benefits.title}>
      {of.length ? <CountStones tells none="" said={said} parts={benefitStones(of)} /> : <Says>{said.replace(/\.$/, '')}</Says>}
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
