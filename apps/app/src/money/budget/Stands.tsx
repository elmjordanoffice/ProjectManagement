import { budgetAmounts, budgetPageWords, currencyName, interpolate, slipShare, slipSum } from '@almodeer/i18n';
import { Figure, FigureLine, SumBar, Tile, TrackBars, useLook, Words } from '../../kit';
import type { BudgetSeen } from './contract';
import { budgetWaits } from './waits';

/**
 * Where the cost ends, drawn against the budget: what is spent, what is left, and what goes over it. By how much it goes over
 * is the lead tile's to say, and how much is spent the costs' own, so neither is said here again. Too early for a forecast, it
 * says what the forecast waits for.
 */
export function FinalCost({ seen: { page, forecast }, href }: { seen: BudgetSeen; href: string }) {
  const { locale } = useLook();
  const w = budgetPageWords(locale);
  const { tiles: t } = w;
  const { atRateMinor: ends, plannedMinor: planned, spentMinor: spent } = forecast;
  const write = budgetAmounts(locale, page.digits, [planned]);
  const said = (minor: bigint) => slipSum(locale, minor, page.digits, page.currency);
  const over = ends !== null && ends > planned ? ends - planned : 0n;
  const inside = ends !== null && ends < planned ? planned - ends : 0n;
  // Money already past the budget is over it whatever the forecast says.
  const past = over > 0n ? over : spent > planned ? spent - planned : 0n;
  const share = forecast.earnedShare ?? 0;
  // Work that has cost no more than it is worth sets no pace: the rest is counted at its budget.
  const under = ends === forecast.asBudgetedMinor ? w.sums.plan : share < 1 ? interpolate(t.atPace, { percent: slipShare(locale, share) }) : t.ifSo;
  return (
    <Tile tone={over > 0n ? 'risk' : 'plain'} name={ends === null ? t.budget.trim() : t.final} under={ends === null ? undefined : under} open={ends === null ? undefined : { href, words: t.openForecast }}>
      <Figure size="sum" value={write(ends ?? planned)} unit={currencyName(locale, page.currency, write(ends ?? planned))} />
      {over > 0n ? null : (
        <Words as="note" tone="mute" style={{ marginTop: 6 }}>
          {ends === null
            ? interpolate(forecast.case === 'no_costs' ? t.unspent : w.tooEarly, budgetWaits(locale, forecast))
            : inside > 0n
              ? interpolate(t.inside, { amount: write(inside) })
              : t.onBudget}
        </Words>
      )}
      <SumBar
        parts={[
          { id: 'spent', share: Number(spent < planned ? spent : planned), is: 'done' },
          { id: 'left', share: Number(planned > spent ? planned - spent : 0n), is: 'unused' },
          { id: 'over', share: Number(past), is: 'late' },
        ]}
        said={interpolate(over > 0n ? t.saidOver : inside > 0n ? t.saidInside : t.said, { spent: said(spent), budget: said(planned), over: said(over), rest: said(inside) })}
        start={spent > 0n ? t.spentRow : null}
        end={
          ends === null ? null : (
            <>
              {t.budget}
              <Words tone="ink" weight="600" piece>
                {write(planned)}
              </Words>
            </>
          )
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
  // What is spent is told by the costs. Here it stands against what the work is worth.
  const more = forecast.spentMinor - forecast.earnedMinor;
  const against = more === 0n ? t.worthSame : interpolate(more > 0n ? t.worthMore : t.worthLess, { amount: sum(more > 0n ? more : -more) });
  const [done, spent] = [forecast.earnedShare ?? 0, forecast.spentShare ?? 0];
  const [donePart, spentPart] = [slipShare(locale, done), slipShare(locale, spent)];
  return (
    <Tile name={t.work}>
      <FigureLine value={donePart.replace(/[\u2066\u2069]/g, '')} words={t.workDone} note={interpolate(t.moneySpent, { percent: spentPart })} />
      <TrackBars
        none=""
        rows={[
          { id: 'done', name: t.done, amount: interpolate(t.worth, { amount: sum(forecast.earnedMinor) }), share: done },
          { id: 'spent', name: t.spentRow, amount: against, share: spent, is: spent > 1 ? 'late' : 'done' },
        ]}
      />
    </Tile>
  );
}
