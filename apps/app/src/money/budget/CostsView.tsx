import { budgetCostsTo, budgetDay, budgetPageWords, budgetUnit, interpolate } from '@almodeer/i18n';
import { Done, PageHead, Second, Third, Tile, TileActs, TilePage, useLook, useTilesInFrame, Words } from '../../kit';
import { BackTo } from '../../kit/parts/BackTo';
import type { BudgetActs, BudgetSeen } from './contract';
import { Months } from './Months';
import { useSums } from './sums';
import { DONE, usePanels } from './usePanels';

/** Every cost, month by month: the page behind Budget's costs. The ways they come in stand beside them, with what the last import brought. */
export function CostsView({ seen, acts, back }: { seen: BudgetSeen; acts: BudgetActs; back: string }) {
  const { locale, m } = useLook();
  const { page, forecast, today, readOnly } = seen;
  const { open, did, panels } = usePanels(seen, acts, null);
  const { costs: w, tiles } = budgetPageWords(locale);
  const { exact } = useSums(page);
  const home = { words: m.money.budget.title, href: back };
  useTilesInFrame({ name: tiles.costs, back: home });
  const [last] = page.imports;
  return (
    <>
      <TilePage head={<PageHead back={<BackTo {...home} />} title={w.title} line={budgetCostsTo(locale, forecast.costsTo, today)} />}>
        <Tile size="lead" name={tiles.costsEach} under={budgetUnit(locale, page.currency)}>
          <Months seen={seen} onCost={(id) => open({ is: 'cost', id })} onImport={() => open({ is: 'import' })} />
        </Tile>
        {readOnly ? null : (
          <Tile size="beside" name={tiles.entering}>
            <Words tone="mute">{last ? interpolate(tiles.lastImport, { kept: String(last.rowsKept), read: String(last.rowsRead), total: exact(last.totalMinor), date: budgetDay(locale, last.importedOn, today) }) : tiles.fromFinance}</Words>
            <TileActs>
              <Second onPress={() => open({ is: 'import' })}>{m.money.budget.importCosts}</Second>
              <Third onPress={() => open({ is: 'newCost' })}>{m.money.budget.addCost}</Third>
            </TileActs>
            {did ? <Done key={did.words} {...did} landing={DONE} /> : null}
          </Tile>
        )}
      </TilePage>
      {panels}
    </>
  );
}
