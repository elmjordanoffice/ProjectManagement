/**
 * How the forecast of cost is worked out: the page behind Budget's final cost. The whole budget as one bar cut by its
 * lines with both ends it could reach, where the extra comes from, and the two sums a person can redo.
 */
import { BUDGET_WIDE } from '@almodeer/charts';
import { budgetExtraTitle, budgetHeadline, budgetPageWords } from '@almodeer/i18n';
import { BudgetBar } from '../../drawings';
import { PageHead, Tile, TilePage, useLook, usePage, useTilesInFrame } from '../../kit';
import { BackTo } from '../../kit/parts/BackTo';
import type { BudgetActs, BudgetLine, BudgetPages, BudgetSeen } from './contract';
import { Extra, startedOf } from './Extra';
import { LineList } from './Lines';
import { usePanels } from './usePanels';
import { Working } from './Working';

export function ForecastView({ seen, acts, back, pages }: { seen: BudgetSeen; acts: BudgetActs; back: string; pages: BudgetPages }) {
  const { locale, m } = useLook();
  const { page, forecast, today } = seen;
  const { open, panels } = usePanels(seen, acts, null);
  const w = budgetPageWords(locale);
  const home = { words: m.money.budget.title, href: back };
  useTilesInFrame({ name: w.tiles.final, back: home });
  const { lines, basis } = budgetHeadline({ locale, today }, forecast, page);
  const onLine = (id: string) => open({ is: 'line', id });
  const started = startedOf(page.lines);
  return (
    <>
      <TilePage head={<PageHead back={<BackTo {...home} />} title={w.tiles.final} stands={lines.join(' ')} line={[basis?.words, basis?.against?.words].filter(Boolean).join('. ')} />}>
        <Tile size="full" name={w.tiles.againstBudget}>
          <Against {...{ seen, onLine }} tableHref={pages.table} />
        </Tile>
        {started.length ? (
          <Tile name={budgetExtraTitle(locale, started.filter((line: BudgetLine) => BigInt(line.spentMinor) > BigInt(line.earnedMinor)).map((line) => line.name))}>
            <Extra page={page} tableHref={pages.table} />
          </Tile>
        ) : null}
        <Tile name={w.sums.title}>
          <Working seen={seen} />
        </Tile>
      </TilePage>
      {panels}
    </>
  );
}

/** One bar with its lines' names under it where there is room, and a bar for each line where there isn't. */
function Against({ seen, onLine, tableHref }: { seen: BudgetSeen; onLine: (id: string) => void; tableHref: string }) {
  const { scale } = useLook();
  const { page, forecast } = seen;
  if (usePage().width / scale < BUDGET_WIDE) return <LineList {...{ seen, onLine, tableHref }} />;
  return <BudgetBar lines={page.lines} plannedMinor={page.plannedMinor} planMinor={forecast.asBudgetedMinor} paceMinor={forecast.atRateMinor} money={page} onLine={onLine} />;
}
