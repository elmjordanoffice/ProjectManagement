import { costMonths } from '@almodeer/domain';
import { budgetCostsTo, budgetDay, budgetPageWords, budgetUnit, interpolate, pluralise } from '@almodeer/i18n';
import { Done, PageHead, Second, Third, Tile, TileActs, TilePage, TrackBars, useLook, useTilesInFrame, Words } from '../../kit';
import { BackTo } from '../../kit/parts/BackTo';
import type { BudgetActs, BudgetSeen } from './contract';
import { Months } from './Months';
import { useSums } from './sums';
import { DONE, usePanels } from './usePanels';

/** The lines drawn beside the months. The rest are one sum under them. */
const LINES = 5;

/** So many costs are no higher than what stands beside them. */
const LOW = 6;

/** Every cost, month by month: the page behind Budget's costs. What each line has taken stands beside them, over what the last import brought and the ways more come in. */
export function CostsView({ seen, acts, back }: { seen: BudgetSeen; acts: BudgetActs; back: string }) {
  const { locale, m } = useLook();
  const { page, forecast, today, finished, readOnly } = seen;
  const { open, did, panels } = usePanels(seen, acts, null);
  const { costs: w, lines: l, tiles } = budgetPageWords(locale);
  const { exact, table } = useSums(page);
  const home = { words: m.money.budget.title, href: back };
  useTilesInFrame({ name: tiles.costs, back: home });
  const [last] = page.imports;
  const spent = page.lines.filter((line) => BigInt(line.spentMinor) !== 0n).sort((a, b) => (BigInt(a.spentMinor) < BigInt(b.spentMinor) ? 1 : -1));
  // One more than fits takes the room of the sum that would stand for it.
  const shown = spent.length > LINES + 1 ? spent.slice(0, LINES) : spent;
  const rest = spent.slice(shown.length);
  const restMinor = rest.reduce((sum, line) => sum + BigInt(line.spentMinor), 0n);
  // Of all that is spent.
  const share = (minor: string | bigint) => Math.max(0, Number(minor)) / Math.max(1, Number(page.spentMinor));
  // A month that hasn't come has its own way to import on its row.
  const { awaited } = costMonths(page.costs, { today, finished: finished || readOnly });
  const said = last ? interpolate(tiles.lastImport, { kept: String(last.rowsKept), read: String(last.rowsRead), total: exact(last.totalMinor), date: budgetDay(locale, last.importedOn, today) }) : spent.length ? null : tiles.fromFinance;
  return (
    <>
      <TilePage head={<PageHead back={<BackTo {...home} />} title={w.title} line={budgetCostsTo(locale, forecast.costsTo, today)} />}>
        <Tile size={readOnly && !spent.length ? 'full' : 'lead'} name={tiles.costsEach} under={budgetUnit(locale, page.currency)}>
          <Months seen={seen} onCost={(id) => open({ is: 'cost', id })} onImport={() => open({ is: 'import' })} />
        </Tile>
        {readOnly && !spent.length ? null : (
          <Tile size="beside" fits={page.costs.length > LOW} name={spent.length ? tiles.costsByLine : tiles.entering} under={spent.length ? interpolate(tiles.ofAll, { total: table(page.spentMinor), unit: budgetUnit(locale, page.currency) }) : undefined}>
            {spent.length ? (
              <TrackBars
                none=""
                rows={[
                  ...shown.map((line) => ({ id: line.id, name: line.name, amount: table(line.spentMinor), share: share(line.spentMinor), open: { onPress: () => open({ is: 'line', id: line.id }) } })),
                  ...(rest.length ? [{ id: 'rest', name: pluralise(locale, l.more, rest.length), amount: table(restMinor), share: share(restMinor) }] : []),
                ]}
              />
            ) : null}
            {readOnly ? null : (
              <>
                {said ? (
                  <Words tone="mute" style={{ marginTop: spent.length ? 14 : 0 }}>
                    {said}
                  </Words>
                ) : null}
                <TileActs>
                  {awaited ? (
                    <Second onPress={() => open({ is: 'newCost' })}>{m.money.budget.addCost}</Second>
                  ) : (
                    <>
                      <Second onPress={() => open({ is: 'import' })}>{m.money.budget.importCosts}</Second>
                      <Third onPress={() => open({ is: 'newCost' })}>{m.money.budget.addCost}</Third>
                    </>
                  )}
                </TileActs>
              </>
            )}
            {did ? <Done key={did.words} {...did} landing={DONE} /> : null}
          </Tile>
        )}
      </TilePage>
      {panels}
    </>
  );
}
