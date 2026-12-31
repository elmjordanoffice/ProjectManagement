import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { TileSize } from '@almodeer/tokens';
import { calendarDaysBetween } from '@almodeer/domain';
import { deliveryWords, finishedText, goLiveSaid, interpolate, slipDay, slipNoDay, slipSum, slipWords } from '@almodeer/i18n';
import { Act, Figure, FigureLine, GroupHeading, Loading, NotLoaded, PinGrid, SumBar, Tile, CountStones, useLook, Words, type Press, type Way } from '../kit';
import { useFinish } from '../plan/finish';
import { PAGE_HREF } from '../shell/navOrder';
import { useBudgetSummary, useStatus, type BudgetSummary } from '../status/data';
import { useDayPage } from './day';
import type { Commitment } from '../commitments/data';
import { costOf, countsOf, goLiveOf, type Cost, type GoLive } from './standing';

/** What a tile stands on while it isn't here: on its way, or not to be had. */
interface Read {
  data?: unknown;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
}

interface OwnStands {
  commitments: readonly Commitment[];
  name: string;
  /** The page that has their work. */
  open: Way;
}

export interface Standing {
  key: string;
  tile: (size: TileSize) => ReactNode;
  /** Stands for the whole group until it is known what is in it. */
  waits?: boolean;
}

/**
 * How the project stands: when it goes live, its commitments and what it will cost, for what is known of each. A project may
 * have no go-live date yet, or no budget, so the tiles come together once each is known: none is named and then goes.
 * `own` is for someone on the team: the commitments are theirs alone, and nothing is said of the money.
 */
export function useStands(own: OwnStands | null = null): Standing[] {
  const { day, go, projectId, say } = useDayPage();
  const status = useStatus(projectId);
  const { finish } = useFinish(projectId);
  const budget = useBudgetSummary();
  const t = say.tiles;
  const goLive = goLiveOf(finish);
  const counts = countsOf(own?.commitments ?? day.work.data?.commitments ?? []);
  const { name = t.commitments, open: listed = { words: t.openCommitments, ...go({ href: PAGE_HREF.commitments }) } } = own ?? {};
  const cost = costOf(budget.data ?? null);
  const standing = (key: string, read: Read, name: string, known: ((size: TileSize) => ReactNode) | null): Standing[] => {
    if (known) return [{ key, tile: known }];
    return read.isError && !read.data ? [{ key, tile: (size) => <Waits key={key} size={size} name={name} read={read} /> }] : [];
  };
  if ([status, day.work, budget].some((read) => read.isLoading)) return [{ key: 'stands', waits: true, tile: (size) => <Waits key="stands" size={size} /> }];
  return [
    ...standing('goLive', status, t.goLive, goLive && ((size) => <GoLiveTile key="goLive" size={size} of={goLive} open={own ? undefined : { words: t.openForecast, href: PAGE_HREF.health }} tries={own ? undefined : go({ href: PAGE_HREF.whatIf })} />)),
    ...standing('commitments', day.work, name, counts && ((size) => {
      const { value, words, tone, note, parts, said } = say.commitmentsAre(counts);
      return (
        <Tile key="commitments" size={size} name={name} open={listed}>
          <FigureLine value={value} words={words} tone={tone} {...(note ? { note } : null)} />
          <CountStones
            none=""
            said={said}
            parts={(['done', 'late', 'risk', 'due'] as const).flatMap((is) => (counts[is] ? [{ is, count: counts[is], ...(is === 'due' || !parts ? null : { words: parts[is] }) }] : []))}
          />
        </Tile>
      );
    })),
    ...standing('cost', budget, t.cost, cost && ((size) => <CostTile key="cost" size={size} of={cost} money={budget.data!.money} open={{ words: t.openBudget, href: PAGE_HREF.budget }} />)),
  ];
}

/** The group itself, one to three tiles of one size, and a heading only where there is something under it. */
export function Stands({ of, name, beside, first }: { of: readonly Standing[]; /** The group's, where it isn't the project's own. */ name?: string; /** A day with nothing late has one tile more: the next date. */ beside: NextDateProps | null; /** Nothing stands over it, so the page's own line is its heading. */ first: boolean }) {
  const { say } = useDayPage();
  const count = of.length + (beside ? 1 : 0);
  if (!count) return null;
  const size: TileSize = count === 1 ? 'full' : count === 3 ? 'third' : 'half';
  return (
    <>
      {first || of.some((one) => one.waits) ? null : <GroupHeading>{name ?? say.tiles.stands}</GroupHeading>}
      {of.map((one) => one.tile(size))}
      {beside ? <NextDate size={size} {...beside} /> : null}
    </>
  );
}

/** One of them that isn't here: on its way, or not to be had. */
export function Waits({ size, name, read }: { size: TileSize; name?: string; read?: Read }) {
  return (
    <Tile size={size} name={name}>
      {read ? <NotLoaded error={read.error} onRetry={() => void read.refetch()} /> : <Loading blocks={[{ kind: 'title' }, { kind: 'drawing', height: 110 }]} />}
    </Tile>
  );
}

/** Where the cost ends against the budget, with what is spent of it. */
export function CostTile({ size, of: { ends, budget, spent, over, inside, begun }, money: { digits, currency }, open }: { size: TileSize; of: Cost; money: BudgetSummary['money']; open?: Way }) {
  const { locale } = useLook();
  const { say } = useDayPage();
  const t = say.tiles;
  const sum = (minor: bigint) => slipSum(locale, minor, digits, currency);
  const against = over > 0n ? interpolate(t.costOver, { amount: say.amount(over, digits) }) : ends === null ? (begun ? t.costEarly : t.costNone) : inside > 0n ? interpolate(t.costInside, { amount: say.amount(inside, digits) }) : t.costOn;
  return (
    <Tile size={size} name={ends === null ? t.budget : t.cost} open={open}>
      <Figure size="sum" value={say.amount(ends ?? budget, digits)} unit={say.currency(currency, say.amount(ends ?? budget, digits))} />
      <Words as="note" weight={over > 0n ? '600' : undefined} tone={over > 0n ? 'lateInk' : 'mute'} style={{ marginTop: 6 }}>
        {against}
      </Words>
      {ends === null ? null : (
        <Words as="note" tone="mute">
          {t.costBasis}
        </Words>
      )}
      <SumBar
        parts={[
          { id: 'spent', share: Number(spent < budget ? spent : budget), is: 'done' },
          { id: 'left', share: Number(budget > spent ? budget - spent : 0n), is: 'unused' },
          { id: 'over', share: Number(over), is: 'late' },
        ]}
        said={interpolate(over > 0n && ends !== null ? t.costSaidOver : t.costSaid, { spent: sum(spent), budget: sum(budget), over: sum(over) })}
        start={<Amount of={t.spent} amount={say.amount(spent, digits)} />}
        end={<Amount of={t.ofBudget} amount={say.amount(budget, digits)} />}
      />
    </Tile>
  );
}

/** An amount under a bar's end, the figure stronger than the word beside it. */
function Amount({ of, amount }: { of: string; amount: string }) {
  const [before = '', after = ''] = of.split('{amount}');
  return (
    <>
      {before}
      <Words tone="ink" weight="600" piece>
        {amount}
      </Words>
      {after}
    </>
  );
}

export function GoLiveTile({ size, of, open, tries }: { size: TileSize; of: GoLive; open?: Way; /** Where a change that would move it is tried, for the managers. */ tries?: Press }) {
  const { locale, m } = useLook();
  const { say, today } = useDayPage();
  const at = { locale, today };
  const t = say.tiles;
  if (of.is === 'live' || of.is === 'delivered') {
    const { on, after, waits } = of.is === 'live' ? { on: finishedText(locale, of.on, of.days), after: null, waits: null } : deliveryWords(locale, today, of.delivered);
    return (
      <Tile size={size} name={t.goLive} open={open}>
        <Words as="title" style={{ marginTop: 6 }}>
          {on}
        </Words>
        {after || waits ? (
          <Words tone="mute" style={{ marginTop: 4 }}>
            {[after, waits].filter(Boolean).join(say.comma)}
          </Words>
        ) : null}
      </Tile>
    );
  }
  if (of.is === 'asked') {
    return (
      <Tile size={size} name={t.goLive} open={open}>
        <Words tone="mute" style={{ marginTop: 6 }}>
          {slipNoDay(locale, of)}
        </Words>
        <PinGrid today={today} pins={[{ id: 'contract', on: of.contract, words: say.pinContract(of.contract) }]} said={goLiveSaid(at, { on: of.contract }, { plan: null, pace: null, unlinked: of.unlinked })} />
      </Tile>
    );
  }
  const { contract, days, on, plan, pace } = of;
  const basis = slipWords(locale).basis[of.basis];
  const late = days !== null && days > 0;
  const pins = [...(contract && contract !== on ? [{ id: 'contract', on: contract, words: say.pinContract(contract) }] : []), { id: 'lands', on, words: contract === on ? say.pinContract(on) : slipDay(at, on, true), late }];
  return (
    <Tile size={size} name={t.goLive} open={open}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', columnGap: 16 }}>
        <View style={{ flexShrink: 1 }}>{days ? <FigureLine {...say.daysOff(days)} tone={late ? 'late' : 'ink'} note={basis} /> : <Dated words={days === 0 ? t.onDate : slipDay(at, on)} note={basis} />}</View>
        {tries ? (
          <View style={{ marginBottom: -7 }}>
            <Act small {...tries}>
              {m.whatIf.title}
            </Act>
          </View>
        ) : null}
      </View>
      <PinGrid today={today} pins={pins} late={late && contract ? [contract, on] : null} said={goLiveSaid(at, { on: contract ?? on }, { plan, pace })} />
    </Tile>
  );
}

function Dated({ words, note }: { words: string; note: string }) {
  return (
    <>
      <Words as="title" style={{ marginTop: 6 }}>
        {words}
      </Words>
      <Words as="note" tone="mute" style={{ marginTop: 2 }}>
        {note}
      </Words>
    </>
  );
}

interface NextDateProps {
  of: Commitment;
  name: string;
}

/** The next date of the contract that nothing has met, and where the Schedule has it. */
function NextDate({ size, of, name }: NextDateProps & { size: TileSize }) {
  const { locale } = useLook();
  const { openTask, say, today } = useDayPage();
  const at = { locale, today };
  const days = calendarDaysBetween(today, of.due);
  const early = of.finish < of.due && of.finish >= today;
  return (
    <Tile size={size} name={name} open={{ words: say.matter.openTask, ...openTask(of.taskId) }}>
      {days ? <FigureLine {...say.daysLeft(days)} note={of.name} /> : <Dated words={say.tiles.isToday} note={of.name} />}
      <PinGrid
        today={today}
        pins={[...(early ? [{ id: 'planned', on: of.finish, words: slipDay(at, of.finish, true) }] : []), { id: 'due', on: of.due, words: say.pinContract(of.due) }]}
        said={early ? `${say.inSchedule(of.name)}: ${say.date(of.finish)}. ${say.clear.contract}: ${say.date(of.due)}.` : `${say.dateOf(of.name)}: ${say.date(of.due)}.`}
      />
    </Tile>
  );
}
