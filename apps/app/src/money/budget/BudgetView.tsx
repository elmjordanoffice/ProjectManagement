/**
 * Budget (docs/ui/pages/roles.md section 12) as a page of tiles: what needs a manager first, then where the cost ends, how
 * the money stands to the work, and each line with what is spent of it. How the forecast is worked out and every cost by
 * itself are pages of their own, one press behind a tile. For the managers alone. Amounts stand by line, never by person.
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { budgetCostsTo, budgetLinesTitle, budgetPageWords, budgetUnit, headlines, interpolate } from '@almodeer/i18n';
import { Done, FootLinks, GroupHeading, PageHead, Second, Tile, TileActs, TilePage, TrackBars, useLook, useTilesInFrame } from '../../kit';
import type { BudgetActs, BudgetLine, BudgetOpen, BudgetPages, BudgetSeen } from './contract';
import { CostsTile, useBehind } from './CostsTile';
import { Lead } from './Lead';
import { leads } from './leads';
import { FinalCost, WorkAndMoney } from './Stands';
import { useSums } from './sums';
import { DONE, usePanels } from './usePanels';

export interface BudgetViewProps {
  seen: BudgetSeen;
  acts: BudgetActs;
  /** What stands open when the page comes. */
  opens?: BudgetOpen;
  pages: BudgetPages;
}

export function BudgetView({ seen, acts, opens = null, pages }: BudgetViewProps) {
  const { locale, m } = useLook();
  const { page, forecast, today } = seen;
  const { open, did, panels } = usePanels(seen, acts, opens);
  const w = budgetPageWords(locale);
  const name = m.money.budget.title;
  useTilesInFrame({ name, back: { words: m.nav.spaces.plan, href: '/plan' } });
  const behind = useBehind(seen);
  const lead = leads(seen);
  const begun = page.lines.length > 0;
  const told = (at: 'costs' | 'lines'): ReactNode => (did?.at === at ? <Done key={did.words} {...did} landing={DONE} /> : null);
  const costs = <CostsTile {...{ seen, open }} enters={lead !== 'behind'} fits={!lead && page.lines.length > LOW} href={pages.costs} told={told('costs')} />;
  return (
    <>
      <TilePage
        head={
          begun ? (
            <PageHead title={name} line={[lead ? null : w.tiles.calm, budgetCostsTo(locale, forecast.costsTo, today)].filter(Boolean).join('. ')} />
          ) : (
            <PageHead title={headlines.budget.none({ locale, today }).lines.join(' ')} line={name} />
          )
        }
      >
        {lead ? <Lead {...{ seen, open, behind, pages }} is={lead} /> : null}
        {begun ? (
          <>
            {lead && page.costs.length ? costs : null}
            {lead ? <GroupHeading>{w.tiles.stands}</GroupHeading> : null}
            <FinalCost seen={seen} href={pages.forecast} />
            {page.costs.length ? <WorkAndMoney seen={seen} /> : null}
            <LinesTile {...{ seen, open }} size={lead ? 'full' : 'lead'} href={pages.table} told={told('lines')} />
            {lead ? null : costs}
            <FootLinks ways={[{ words: w.lines.export, onPress: () => open({ is: 'export' }) }]} />
          </>
        ) : null}
      </TilePage>
      {panels}
    </>
  );
}

/** So many lines are no higher than the costs beside them. */
const LOW = 5;

/** The lines that stand on the page before the rest go to the full table, and one more where that is all there is. */
const SHOWN = 8;

/** Which lines stand here: all of a few; of many, the ones past their own budget first, then as they were written. */
function shownOf(lines: readonly BudgetLine[]): readonly BudgetLine[] {
  if (lines.length <= SHOWN + 1) return lines;
  const past = lines.filter((line) => line.overMinor !== '0');
  const kept = new Set([...past, ...lines.filter((line) => !past.includes(line))].slice(0, SHOWN));
  return lines.filter((line) => kept.has(line));
}

/** Each line with what is spent of its budget. Its name opens its sheet. */
function LinesTile({ seen: { page, readOnly }, open, size, href, told }: { seen: BudgetSeen; open: (what: BudgetOpen) => void; size: 'full' | 'lead'; href: string; told: ReactNode }) {
  const { locale, m } = useLook();
  const { tiles: w } = budgetPageWords(locale);
  const { table } = useSums(page);
  const rest = BigInt(page.plannedMinor) - BigInt(page.spentMinor);
  const under = interpolate(rest < 0n ? w.linesOver : w.linesUnder, { unit: budgetUnit(locale, page.currency), rest: table(rest), over: table(-rest) });
  return (
    <Tile size={size} name={budgetLinesTitle(locale, page.lines.length)} under={under} open={{ href, words: m.money.budget.fullTable }}>
      <TrackBars
        none=""
        rows={shownOf(page.lines).map((line) => {
          const [planned, spent] = [BigInt(line.plannedMinor), BigInt(line.spentMinor)];
          const over = spent > planned;
          return {
            id: line.id,
            name: line.name,
            amount: interpolate(over ? w.ofOver : w.ofPlanned, { spent: table(spent), planned: table(planned), over: table(spent - planned) }),
            share: Number(spent) / Math.max(1, Number(planned)),
            is: over ? 'late' : 'done',
            open: { onPress: () => open({ is: 'line', id: line.id }) },
          };
        })}
      />
      {readOnly && !told ? null : (
        <TileActs>
          {readOnly ? null : <Second onPress={() => open({ is: 'newLine' })}>{m.money.budget.addLine}</Second>}
          {told ? <View style={{ flexShrink: 1 }}>{told}</View> : null}
        </TileActs>
      )}
    </Tile>
  );
}
