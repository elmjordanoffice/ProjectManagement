import { COST_FORECAST_MIN_PERCENT } from '@almodeer/domain';
import { budgetAmounts, budgetDay, budgetExtraTitle, budgetPageWords, headlines, interpolate, isolate, moneyUnit, slipShare } from '@almodeer/i18n';
import { Go, LeadFoot, LeadLine, Second, Tile, useLook } from '../../kit';
import type { BudgetLine, BudgetOpen, BudgetPages, BudgetSeen } from './contract';
import type { LeadIs } from './leads';
import { useSums } from './sums';

/** A name that still reads as one word on a button. */
const SHORT = 26;

interface LeadProps {
  is: LeadIs;
  seen: BudgetSeen;
  /** The months that are over and have no costs, in words. */
  behind: string | null;
  pages: BudgetPages;
  open: (what: BudgetOpen) => void;
}

/** The page's dark tile: what is so, what it comes from, and what to do about it. */
export function Lead({ is, seen, behind, pages, open }: LeadProps) {
  const { locale, m } = useLook();
  const w = budgetPageWords(locale);
  const { forecast, today } = seen;
  const enter = (
    <>
      <Go arrow onPress={() => open({ is: 'import' })}>
        {m.money.budget.importCosts}
      </Go>
      <Second onPress={() => open({ is: 'newCost' })}>{m.money.budget.addCost}</Second>
    </>
  );
  if (is === 'over') return <Over {...{ seen, pages, open }} />;
  if (is === 'begin')
    return (
      <Tile tone="lead" size="full">
        <LeadLine words={headlines.budget.none({ locale, today }).lines.join(' ')} />
        <LeadFoot behind={{ words: w.begin }}>
          <Go arrow onPress={() => open({ is: 'newLine' })}>
            {m.money.budget.addLine}
          </Go>
          <Second onPress={() => open({ is: 'import' })}>{m.money.budget.importCosts}</Second>
        </LeadFoot>
      </Tile>
    );
  if (is === 'costs')
    return (
      <Tile tone="lead" size="full">
        <LeadLine words={w.tiles.noCosts} />
        <LeadFoot behind={{ words: interpolate(w.waitsForCosts, { percent: slipShare(locale, Number(COST_FORECAST_MIN_PERCENT) / 100) }) }}>{enter}</LeadFoot>
      </Tile>
    );
  return (
    <Tile tone="lead" size="lead">
      <LeadLine words={interpolate(w.tiles.behind, { months: behind ?? '' })} />
      <LeadFoot behind={{ words: interpolate(w.tiles.behindWhy, { date: budgetDay(locale, forecast.costsTo ?? today, today) }) }}>{enter}</LeadFoot>
    </Tile>
  );
}

const beyond = (line: BudgetLine) => BigInt(line.spentMinor) > BigInt(line.earnedMinor);

/** By how much the cost ends over the budget, and the line or lines the extra comes from. */
function Over({ seen: { page, forecast }, pages, open }: Pick<LeadProps, 'seen' | 'pages' | 'open'>) {
  const { locale } = useLook();
  const { tiles: w } = budgetPageWords(locale);
  const { exact } = useSums(page);
  const from = page.lines.filter(beyond);
  const one = from.length === 1 ? from[0]! : null;
  return (
    <Tile tone="lead" size="lead">
      <LeadLine figure={budgetAmounts(locale, page.digits, [forecast.plannedMinor])(forecast.overMinor!)} unit={moneyUnit(locale, page.currency)} words={w.over} />
      <LeadFoot behind={{ words: one ? interpolate(w.extraIn, { line: isolate(one.name), spent: exact(one.spentMinor), worth: exact(one.earnedMinor) }) : budgetExtraTitle(locale, from.map(({ name }) => name)) }}>
        {one ? (
          <Go arrow onPress={() => open({ is: 'line', id: one.id })}>
            {one.name.length <= SHORT ? interpolate(w.open, { line: isolate(one.name) }) : w.openLine}
          </Go>
        ) : (
          <Go arrow href={pages.forecast}>
            {w.seeExtra}
          </Go>
        )}
        {one ? <Second href={pages.forecast}>{w.how}</Second> : null}
      </LeadFoot>
    </Tile>
  );
}
