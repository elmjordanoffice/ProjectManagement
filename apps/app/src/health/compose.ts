/**
 * What Project health shows, from what the server checked and forecast (docs/ui/pages/roles.md section 16). Nothing here
 * judges anything again: it puts the areas and their checks in order, and gathers what is wrong into the rows, the dates
 * and the sums that show it.
 */
import type { StoneState } from '@almodeer/charts';
import { areasWorstFirst, checksWorstFirst, leadCheck, overCapacity, REPLAY, withOff, type CheckState, type DayOff } from '@almodeer/domain';
import {
  chancesMethod,
  earlySaid,
  finishDay,
  finishRelease,
  finishSteps,
  finishSum,
  finishTold,
  forecastMethod,
  forecastSentence,
  healthAsk,
  healthCheckSaid,
  healthPageWords,
  healthRow,
  healthMeasured,
  heardWords,
  outsideLine,
  outsideCard,
  releaseChancesSaid,
  releaseNameOf,
  releaseSoFar,
  releaseStands,
  ringTitle,
  slipBasis,
  slipDay,
  slipDue,
  slipText,
  stretchRows,
  unlinkedWords,
  type ChancesForWords,
  type HealthAt,
  type HealthCheckKey,
  type HealthRowSaid,
  type Locale,
  type RingDomainWord,
  type SlipBit,
} from '@almodeer/i18n';
import type { ContractDay } from '../drawings/chain/contract';
import type { HealthCheck, HealthRing, HealthSeen, Load } from './contract';
import { ADD_TASK, checkOpens, FEEDS, itemOpens, type Opens } from './targets';

export const STONE = { late: 'late', attention: 'risk', fine: 'done', no_data: 'none' } as const satisfies Record<CheckState, StoneState>;
const STATES = ['late', 'attention', 'fine', 'no_data'] as const satisfies readonly CheckState[];

/** Why the finish has nothing to be checked against. */
function finishIs({ forecast: f }: HealthSeen): HealthAt['finish'] {
  if (f.delivered) return 'delivered';
  if (f.case === 'finished') return 'finished';
  if (f.case === 'no_schedule' || f.case === 'unlinked' || f.case === 'no_baseline' || f.case === 'too_early') return f.case;
  return 'no_contract';
}

export const healthAt = (locale: Locale, seen: HealthSeen): HealthAt => ({ locale, today: seen.today, running: seen.running && !seen.archived, money: seen.money, finish: finishIs(seen) });

/* ---------------------------------------------------------------- the seven areas */

export interface Area {
  domain: RingDomainWord;
  name: string;
  /** Its checks, the worst first. */
  checks: readonly HealthCheck[];
  /** How its checks stand, in one line. */
  said: string;
  /** The check its reason comes from; null while nothing in it needs attention. */
  lead: HealthCheck | null;
  /** None of its checks has anything to judge by. */
  little: boolean;
  /** Where nothing in it needs attention: those of its checks that have nothing to judge by, so that it isn't said to be in order. */
  silent: readonly HealthCheck[];
  feed: HealthRing['feed'];
}

export const tallyOf = (checks: readonly HealthCheck[]) => STATES.map((state) => ({ state, n: checks.filter((check) => check.state === state).length })).filter(({ n }) => n > 0);

export function areasOf(at: HealthAt, rings: readonly HealthRing[]): Area[] {
  return areasWorstFirst(rings).map((ring) => {
    const [checks, lead, little] = [checksWorstFirst(ring.checks), leadCheck(ring), ring.tooLittleData];
    // Once go-live was delivered or the project has finished, there are no dates ahead to record anything for.
    const over = ring.domain === 'schedule' && (at.finish === 'delivered' || at.finish === 'finished');
    const silent = lead || over ? [] : checks.filter(({ state }) => state === 'no_data');
    return { domain: ring.domain, name: ringTitle(at.locale, ring.domain), checks, said: healthMeasured(at.locale, checks.map(({ state }) => state)), lead, little, silent, feed: ring.feed };
  });
}

/**
 * Which areas come first: the worst, with the next after it, and then the others in their order. While none needs attention
 * and too little is recorded to judge the project, the first is where recording starts.
 */
export function standsFirst(at: HealthAt, areas: readonly Area[], seen: Pick<HealthSeen, 'running' | 'archived'>): { lead: Area | null; next: Area | null; others: readonly Area[] } {
  const troubled = areas.filter(({ lead }) => lead);
  const little = areas.filter((area) => area.little && askOf(at, area, seen));
  // Its dates come first of what isn't recorded: the finish and the late work are read from them.
  const lead = troubled[0] ?? (little.length * 2 > areas.length ? (little.find(({ domain }) => domain === 'schedule') ?? little[0]!) : null);
  const next = troubled[1] ?? null;
  return { lead, next, others: areas.filter((area) => area !== lead && area !== next) };
}

/**
 * How many of the other areas stand two to a row at their end, not three: those that nothing is recorded of, which need no more
 * height than their one line. The first of them fill the row before, and none is left with a row to itself.
 */
export function lowAmong(others: readonly Pick<Area, 'little'>[]): number {
  const recorded = others.filter(({ little }) => !little).length;
  const left = others.length - Math.ceil(recorded / 3) * 3;
  return left > 0 && left % 2 === 0 ? left : 0;
}

/** How many areas need attention, how many have anything to judge by, and how many have something for every one of their checks. */
export const countAreas = (areas: readonly Area[]) => ({
  of: areas.length,
  troubled: areas.filter(({ lead }) => lead).length,
  judged: areas.filter(({ little }) => !little).length,
  whole: areas.filter(({ lead, little, silent }) => !lead && !little && !silent.length).length,
});

/** What an area's checks say, in their order. */
export function checkedOf(at: HealthAt, area: Area, { forecast }: Pick<HealthSeen, 'forecast'>): { key: HealthCheckKey; state: StoneState; words: SlipBit[] }[] {
  const countOf = (of: HealthCheckKey) => area.checks.find(({ key }) => key === of)?.count ?? 0;
  const [missed, unlinked] = [countOf('dates_missed'), countOf('dates_unlinked') > 0];
  const finish = { name: forecast.key?.name ?? null, on: forecast.likely };
  return area.checks.map((check) => ({ key: check.key, state: STONE[check.state], words: healthCheckSaid(at, check, { missed, unlinked, finish }) }));
}

/* ---------------------------------------------------------------- what is wrong in the open one */

/** The contract dates that land late: those missed already, then those that will be, by their day. */
export const datesOf = (area: Area): ContractDay[] =>
  area.checks
    .filter(({ key }) => key === 'dates_missed' || key === 'dates_expected_missed')
    .flatMap(({ items }) => items)
    .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))
    .map((item) => ({ id: item.id, name: item.name, due: { on: item.date!, or: item.other?.date ?? null, off: item.off ?? null }, lands: item.expected ?? null, met: false, metOn: null }));

export interface HealthLine extends Omit<HealthRowSaid, 'note'> {
  id: string;
  /** Everything said of it: the same party, risk or task can be wrong in more than one way. */
  notes: string[];
  opens: Opens | null;
  /** What to do about it, where there is one thing: writing to a party that went quiet. */
  act: { words: string; opens: Opens } | null;
}

/** A row's day, with the contract's own beside it where that is a day off. */
const dayOf = ({ on, off }: Pick<HealthLine, 'on' | 'off'>): Pick<HealthLine, 'on' | 'off'> => ({ on, ...withOff({ off }) });

/** Checks that are drawn, or said whole by the heading over them. */
const DRAWN: ReadonlySet<HealthCheckKey> = new Set<HealthCheckKey>(['dates_missed', 'dates_expected_missed', 'finish_after_contract', 'forecast_over', 'over_capacity']);
/** What these say of a record is what the area's own heading says of all of them. */
const SAID_ABOVE: ReadonlySet<HealthCheckKey> = new Set<HealthCheckKey>(['parties_unreached', 'unassigned', 'changes_unsent', 'checks_not_passed', 'items_unanswered', 'items_without_criteria']);

/** What is wrong, record by record: what has a date and is late first, then what should have one, then the rest in their checks' order. */
export function linesOf(at: HealthAt, area: Area): HealthLine[] {
  const lines = new Map<string, HealthLine>();
  for (const check of area.checks) {
    if (DRAWN.has(check.key) || (check.state !== 'late' && check.state !== 'attention')) continue;
    if (!check.items.length && check !== area.lead) {
      lines.set(check.key, { id: check.key, name: slipText(healthCheckSaid(at, check)), notes: [], on: null, late: null, opens: checkOpens(check.key, undefined), act: null });
      continue;
    }
    for (const item of check.items) {
      const id = `${item.kind} ${item.id}`;
      const { note, ...said } = healthRow(at, check, item);
      const notes = note && !(check === area.lead && SAID_ABOVE.has(check.key)) ? [note] : [];
      const opens = itemOpens(check.key, item);
      const act = check.key === 'parties_quiet' && at.running && opens ? { words: heardWords(at.locale, at.today).writeTo(item.name), opens } : null;
      const had = lines.get(id);
      if (had) lines.set(id, { ...had, ...(had.on ? {} : dayOf(said)), late: had.late ?? said.late, notes: [...had.notes, ...notes], act: had.act ?? act });
      else lines.set(id, { ...said, id, notes, opens, act });
    }
  }
  const rank = (line: HealthLine) => (line.on ? (line.late ? 0 : 1) : line.undated ? 2 : 3);
  return [...lines.values()].sort((a, b) => rank(a) - rank(b) || (a.on ?? '').localeCompare(b.on ?? ''));
}

/** Whether a list of them has a column of dates. */
export const isDated = (line: HealthLine): boolean => !!line.on || !!line.undated;

/** The one act that helps an area most. Nothing on an archived project is changed, and a closing one is asked for no dates. */
export function askOf(at: HealthAt, area: Area, { running, archived }: Pick<HealthSeen, 'running' | 'archived'>): { words: string; opens: Opens } | null {
  if (archived) return null;
  const feed = healthPageWords(at.locale).feeds;
  if (area.little) return running ? { words: feed[area.feed].ask, opens: { href: FEEDS[area.feed] } } : null;
  if (!area.lead) return null;
  if (!running && asksForDates(area.lead)) return { words: feed.risk_register.ask, opens: { href: FEEDS.risk_register } };
  const opens = checkOpens(area.lead.key, area.lead.items[0]);
  // The dates are drawn together, whichever of their checks leads, so one act is for all of them.
  const dates = datesOf(area).length;
  return opens && { words: healthAsk(at.locale, dates ? { ...area.lead, key: 'dates_missed', count: dates } : area.lead), opens };
}

/** What it lacks is a date to look at it again. */
const asksForDates = ({ key, items }: HealthCheck): boolean => (key === 'risks_incomplete' ? items.every((item) => item.lacks?.join() === 'review_date') : key === 'assumptions_unverified' && items.every((item) => !item.date));

/** Whoever has more work than days in the weeks that are checked, in the plan's own order: never by how much. */
export const heldOver = ({ people }: Pick<Load, 'people'>): Load['people'] => people.filter(({ cells }) => overCapacity(cells));

/* ---------------------------------------------------------------- the finish */

export interface FinishPart {
  title: string;
  /** What is said in place of any sum. */
  said: string | null;
  pace: { name: string; sum: { terms: string; comes: string } | null; told: SlipBit[] } | null;
  plan: { name: string; told: SlipBit[] } | null;
  /** The way to put it right, where no work leads to go-live yet. */
  act: { words: string; opens: Opens } | null;
  /** Where the finish follows the releases: how each one's likely date comes about, and what the work beside them is counted at. */
  follows: string[];
}

/** How the finish is worked out: the sums a person can redo, or why there are none. */
export function finishOf(at: HealthAt, { forecast: f, running }: Pick<HealthSeen, 'forecast' | 'running'>): FinishPart {
  const w = healthPageWords(at.locale).finish;
  const none = { pace: null, plan: null, act: null, follows: [] };
  const said = forecastSentence(at.locale, f, running ? 'manager' : 'other');
  if (f.delivered) return { ...none, title: w.delivered, said };
  if (f.case === 'finished') return { ...none, title: w.finished, said };
  if (f.unlinked && f.key && running) {
    const { act, add } = unlinkedWords(at.locale);
    return { ...none, title: w.title, said, act: f.unlinked.work ? { words: act, opens: { task: f.key.taskId, part: 'order' } } : { words: add, opens: { href: ADD_TASK } } };
  }
  if (f.case !== 'range' || !f.likely || !f.earliest) return { ...none, title: w.title, said };
  const due = f.contract?.date ?? null;
  const [plan, pace] = [slipBasis(at.locale, ['plan']), slipBasis(at.locale, ['pace'])].map((basis) => basis.charAt(0).toUpperCase() + basis.slice(1)) as [string, string];
  // Where the finish follows the releases, one sum of days doesn't give it: each release has its own line.
  const counted = !f.agile && f.pace && f.remaining !== null && f.needed !== null ? { remaining: f.remaining, planned: f.pace.plannedDays, done: f.pace.doneDays, needed: f.needed, on: f.likely, due } : null;
  const follows = f.agile ? [...f.agile.releases.map((release) => finishRelease(at, release)).filter((line) => line !== null), ...finishSteps(at.locale, { pace: f.pace, agile: f.agile })] : [];
  return {
    title: w.title,
    said: null,
    act: null,
    pace: { name: pace, sum: counted && finishSum(at.locale, counted), told: counted ? finishTold(at, counted) : finishDay(at, f.likely, due) },
    plan: { name: plan, told: finishDay(at, f.earliest, due) },
    follows,
  };
}

/** The fewest finished projects one can be compared with (`app.outside_view`). */
const PAST_NEEDED = 3;

export type ViewKey = 'chances' | 'past';
/** A view of the finish that waits for more to be recorded, and how much of it there is. */
export interface EarlyView {
  key: ViewKey;
  name: string;
  said: string;
  have: number;
  need: number;
}
export interface ChancesView {
  of: ChancesForWords;
  /** "Show the 9 stretches". */
  show: string;
}

/** What else can be said of the finish: from how the work has gone so far, and from how the organisation's past projects went. */
export function viewsOf(at: HealthAt, { forecast: f, outside, running }: Pick<HealthSeen, 'forecast' | 'outside' | 'running'>): { chances: ChancesView | null; past: { said: string; basis: string } | null; early: EarlyView[] } {
  const w = healthPageWords(at.locale).early;
  const { locale } = at;
  // Once it has finished, or was delivered and waits, its date is a fact.
  const c = f.delivered || f.case === 'finished' ? null : f.chances;
  const early: EarlyView[] = [];
  let chances: ChancesView | null = null;
  if (c?.case === 'too_early' && running) early.push({ key: 'chances', name: w.chances, said: earlySaid(locale, { what: 'chances', have: c.k, need: REPLAY.minStretches }), have: c.k, need: REPLAY.minStretches });
  if (c?.case === 'chances') chances = { of: c, show: stretchRows(locale, c).show };
  if (!outside || (f.case === 'finished' && !f.delivered)) return { chances, past: null, early };
  if (outside.n >= PAST_NEEDED && outside.late !== undefined) return { chances, past: { said: outsideLine(locale, outside), basis: outsideCard(locale, outside).basis }, early };
  if (running) early.push({ key: 'past', name: w.past, said: earlySaid(locale, { what: 'past', have: outside.n, need: PAST_NEEDED, approach: outside.approach }), have: outside.n, need: PAST_NEEDED });
  return { chances, past: null, early };
}

/** The two dates, each with what it comes to, what they rest on, and how the pace is counted for whoever asks. */
export interface FinishMethod {
  title: string;
  parts: { title: string; body: string }[];
  basis: string;
  after: string;
  pace: { title: string; body: string };
}
/** What the chances come to, or why it is too early, and how they are worked out. */
export interface ChancesMethod {
  of: ChancesForWords;
  name: string;
  title: string;
  parts: { title: string; body: string }[];
  after: string;
  /** Each stretch: its days, what got done of what was owed, and the date it gives, newest first. */
  stretches: ReturnType<typeof stretchRows>['rows'];
}

export function methodOf({ locale }: Pick<HealthAt, 'locale'>, { forecast: f }: Pick<HealthSeen, 'forecast'>): { finish: FinishMethod | null; chances: ChancesMethod | null } {
  if (f.delivered || f.case === 'finished') return { finish: null, chances: null };
  const m = forecastMethod(locale, f, f.calendar);
  const w = healthPageWords(locale);
  const c = f.chances && chancesMethod(locale, f.chances, f.key?.name ?? null, 'manager');
  return {
    finish: m && { title: m.title, parts: [{ title: m.likely, body: m.likelyBody }, { title: m.earliest, body: m.earliestBody }], basis: m.basis, after: m.closing, pace: { title: m.paceTitle, body: m.paceBody } },
    chances: c && {
      of: f.chances!,
      name: f.chances!.case === 'chances' ? w.chances.title : w.early.chances,
      title: c.title,
      parts: [{ title: c.stretchesTitle, body: c.stretchesBody }, { title: c.replayTitle, body: c.replayBody }, { title: c.criticalTitle, body: c.critical }],
      after: c.limits,
      stretches: stretchRows(locale, f.chances!).rows,
    },
  };
}

/* ---------------------------------------------------------------- the releases */

export interface ReleaseLine {
  id: string;
  name: string;
  href: string;
  due: string;
  /** The contract's own day, where that is a day off and `due` the working day before it. */
  off?: DayOff;
  /** How much of it is done, and the day it was planned for where that is another. */
  soFar: string[];
  /** How many of the sprints or stretches so far make its date, with a stone for each, filled where it does. */
  chances: { said: string; stones: readonly StoneState[] } | null;
  /** What its chances assume, or why there are none yet. The same for every release, so it is said once. */
  basis: string | null;
  /** Its likely day, or the day it was delivered, or why it has neither. */
  stands: SlipBit[];
}

/** Each release with a milestone, against that milestone's date. */
export function releasesOf(at: HealthAt, { releases, forecast }: Pick<HealthSeen, 'releases' | 'forecast'>): ReleaseLine[] {
  return releases.flatMap((release) => {
    if (!release.milestone?.due) return [];
    const name = releaseNameOf(at.locale, release);
    const { off } = release.milestone;
    const c = forecast.releaseChances?.find(({ releaseId }) => releaseId === release.id);
    const chances = c ? releaseChancesSaid(at.locale, c, (day) => slipDay(at, day), slipDue(at, { on: release.milestone.due, off })) : null;
    return [
      {
        id: release.id,
        name,
        href: `/plan/backlog/releases/${release.number}`,
        due: release.milestone.due,
        ...withOff({ off }),
        soFar: releaseSoFar(at, release.forecast, release.milestone.due),
        chances: c && chances?.count ? { said: chances.count, stones: Array.from({ length: c.m === null ? 0 : c.k }, (_, i) => (i < c.m! ? 'done' : 'open')) } : null,
        basis: chances?.basis ?? null,
        stands: releaseStands(at, release.forecast, release.milestone.due),
      },
    ];
  });
}
