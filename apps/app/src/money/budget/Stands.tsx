import { COST_FORECAST_MIN_PERCENT } from '@almodeer/domain';
import { budgetAmounts, budgetPageWords, interpolate, moneyUnit, slipShare, slipSum } from '@almodeer/i18n';
import { Figure, FigureLine, SumBar, Tile, TrackBars, useLook, Words } from '../../kit';
import type { BudgetSeen } from './contract';

/** Where the cost ends, drawn against the budget: what is spent, what is left, and what goes over it. Too early for a forecast, it says what the forecast waits for. */
export function FinalCost({ seen: { page, forecast }, href }: { seen: BudgetSeen; href: string }) {
  const { locale } = useLook();
  const w = budgetPageWords(locale);
  const { tiles: t } = w;
  const { atRateMinor: ends, plannedMinor: planned, spentMinor: spent } = forecast;
  const write = budgetAmounts(locale, page.digits, [planned]);
  const said = (minor: bigint) => slipSum(locale, minor, page.digits, page.currency);
  const share = (percent: number | bigint) => slipShare(locale, Number(percent) / 100);
  const over = ends !== null && ends > planned ? ends - planned : 0n;
  const inside = ends !== null && ends < planned ? planned - ends : 0n;
  // Money already past the budget is over it whatever the forecast says.
  const past = over > 0n ? over : spent > planned ? spent - planned : 0n;
  const number = (minor: bigint) => (
    <Words tone="ink" weight="600" piece>
      {write(minor)}
    </Words>
  );
  return (
    <Tile tone={over > 0n ? 'risk' : 'plain'} name={ends === null ? t.budget.trim() : t.final} under={ends === null ? undefined : t.ifSo} open={ends === null ? undefined : { href, words: t.openForecast }}>
      <Figure size="sum" value={write(ends ?? planned)} unit={moneyUnit(locale, page.currency)} />
      <Words as="note" weight={over > 0n ? '600' : '400'} tone={over > 0n ? 'lateInk' : 'mute'} style={{ marginTop: 6 }}>
        {ends === null
          ? interpolate(forecast.case === 'no_costs' ? t.unspent : w.tooEarly, { percent: share(COST_FORECAST_MIN_PERCENT), done: share((forecast.earnedShare ?? 0) * 100) })
          : over > 0n
            ? interpolate(t.overBudget, { amount: write(over) })
            : inside > 0n
              ? interpolate(t.inside, { amount: write(inside) })
              : t.onBudget}
      </Words>
      <SumBar
        parts={[
          { id: 'spent', share: Number(spent < planned ? spent : planned), is: 'done' },
          { id: 'left', share: Number(planned > spent ? planned - spent : 0n), is: 'unused' },
          { id: 'over', share: Number(past), is: 'late' },
        ]}
        said={interpolate(over > 0n ? t.saidOver : inside > 0n ? t.saidInside : t.said, { spent: said(spent), budget: said(planned), over: said(over), rest: said(inside) })}
        start={
          <>
            {number(spent)}
            {t.spent}
          </>
        }
        end={
          <>
            {t.budget}
            {number(planned)}
          </>
        }
      />
    </Tile>
  );
}

/** How much of the work is done and how much of the money is spent, one under the other, each of its whole. */
export function WorkAndMoney({ seen: { page, forecast } }: { seen: BudgetSeen }) {
  const { locale } = useLook();
  const { tiles: t } = budgetPageWords(locale);
  const sum = (minor: bigint) => slipSum(locale, minor, page.digits, page.currency);
  const [done, spent] = [forecast.earnedShare ?? 0, forecast.spentShare ?? 0];
  const [donePart, spentPart] = [slipShare(locale, done), slipShare(locale, spent)];
  return (
    <Tile name={t.work}>
      <FigureLine value={donePart.replace(/[\u2066\u2069]/g, '')} words={t.workDone} note={interpolate(t.moneySpent, { percent: spentPart })} />
      <TrackBars
        none=""
        rows={[
          { id: 'done', name: t.done, amount: interpolate(t.worth, { amount: sum(forecast.earnedMinor) }), share: done },
          { id: 'spent', name: t.spentRow, amount: sum(forecast.spentMinor), share: spent, is: spent > 1 ? 'late' : 'done' },
        ]}
      />
    </Tile>
  );
}
