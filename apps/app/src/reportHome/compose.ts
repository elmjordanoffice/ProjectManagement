/** What Report's home shows (docs/ui/house-style.md section 9), put together from what the server worked out. Nothing here judges or forecasts anything again. */
import { finishOf, goLiveLands, withOff } from '@almodeer/domain';
import { deliveryWords, finishedText, headlines, joinList, postLaneWords, slipText, type HeadlineAt, type HeadlineSaid, type Locale } from '@almodeer/i18n';
import type { Lane } from '../drawings/slip/contract';
import type { ReportListRow } from '../reports/data';
import type { BudgetSummary, ForecastView, StatusView } from '../status/data';
import { standsSaid, stoodOf } from '../today/sponsor/sponsor';

/** The project's budget, for whoever is given it. */
export type Budget = Pick<BudgetSummary, 'forecast' | 'money'>;

/**
 * Time, money and work, each as a share of what was promised. Time needs the project's first day and the contract's date, and
 * has no lane once go-live is delivered or done: that day is said in words. Money needs costs, and work the budget's lines.
 */
export function lanesOf({ start, today, forecast, budget }: { start: string | null; today: string; forecast: ForecastView | null; budget: Budget | null }): Lane[] {
  const lanes: Lane[] = [];
  const finish = forecast && finishOf(forecast);
  if (start && finish?.contract && !finish.finished && !finish.delivered)
    lanes.push({ kind: 'time', start, today, due: { on: finish.contract.date, ...withOff(finish.contract) }, lands: goLiveLands(finish) });
  if (!budget || budget.forecast.case === 'no_lines') return lanes;
  const { money, forecast: f } = budget;
  if (f.costsTo) lanes.push({ kind: 'money', ...money, budget: String(f.plannedMinor), spent: String(f.spentMinor), spentTo: f.costsTo, lands: { plan: String(f.asBudgetedMinor), pace: f.atRateMinor === null ? null : String(f.atRateMinor) } });
  if (f.plannedMinor > 0n) lanes.push({ kind: 'work', ...money, whole: String(f.plannedMinor), done: String(f.earnedMinor) });
  return lanes;
}

/** Once go-live is delivered or done, its day and what it still waits for; null before that. */
export function landedSaid({ locale, today }: HeadlineAt, forecast: ForecastView | null): string | null {
  const finish = forecast && finishOf(forecast);
  if (finish?.finished) return finishedText(locale, finish.finished.on, finish.finished.days);
  return finish?.delivered ? deliveryWords(locale, today, finish.delivered).line : null;
}

/** Where time and money land, in one line: "99 days late and SAR 308,654 over". Null without a lane that says so. */
export function landsSaid(locale: Locale, lanes: readonly Lane[]): string | null {
  const words = lanes.filter(({ kind }) => kind !== 'work').map((lane) => postLaneWords(locale, lane));
  const known = words.flatMap(({ says }) => says.filter(({ strong }) => strong).map(({ words: said }) => said));
  const said = known.length ? joinList(locale, known) : words.length ? slipText([words[0]!.large]) : null;
  return said && said.charAt(0).toUpperCase() + said.slice(1);
}

/** A report that went out, as far as the page's line needs it. */
type Sent = Pick<ReportListRow, 'audience' | 'sentOn'>;

export interface Sees {
  says: HeadlineSaid;
  /** What the page's line leaves out, which the line under it says: the status, or that there is none yet. */
  under: 'since' | 'status' | 'none';
}

/**
 * What the sponsor sees of the project, in the page's large line. Before the project has a status, nobody
 * sees one, so the line is about the reports, or says so. While all is well and the last report to the sponsor is newer than the status, that report is the news.
 * `sent` is null where it couldn't be read: then nothing is said of it.
 */
export function sponsorSees(at: HeadlineAt, status: Pick<StatusView, 'shown' | 'noStatus' | 'since' | 'sponsorName'> & Parameters<typeof stoodOf>[0], sent: readonly Sent[] | null, start: string | null): Sees {
  const { report } = headlines;
  if (!status.shown) return { says: sent && !sent.length ? report.none(at) : status.noStatus === 'no_schedule' ? report.early(at) : headlines.project.none(at), under: 'none' };
  if (!status.sponsorName || status.shown === 'finished') return { says: standsSaid(at, stoodOf(status), start), under: 'since' };
  if (status.shown !== 'on_track') return { says: report.sees(at, { status: status.shown === 'at_risk' ? 'risk' : 'off' }), under: 'since' };
  const has = !!sent?.some((r) => r.audience === 'sponsor' && r.sentOn !== null && r.sentOn >= status.since);
  return has ? { says: report.sent(at), under: 'status' } : { says: report.track(at), under: 'since' };
}
