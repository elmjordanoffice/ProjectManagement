/**
 * The sentences of Project health (docs/ui/pages/roles.md section 16), from what the server checked. Each check is said the
 * same way wherever it stands: as an area's one reason, in the list of the area's measures, and over what is wrong. Which area
 * and which check come first is the domain's (`ringOrder.ts`).
 */
import { defaultColumnName, releaseNameOf, sprintName, workPhrase, type ReleaseForWords } from './agileWords';
import { budgetAmounts } from './budgetPageWords';
import { secondCount } from './counts';
import type { OffDay } from './dayOff';
import { unlinkedWords } from './finishWords';
import { asHeading, formatDate, formatNumber, interpolate, intlTag, pluralise, type Locale, type Plural } from './format';
import type { OutsideView } from './foresightWords';
import { headlines, type HeadlineAt, type HeadlineSaid } from './headlines';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { currencyName } from './moneyFormat';
import { isolateName, joinList, personName } from './names';
import { earlyReasons, paceText, type AgileForWords, type RingDomainWord } from './reportingWords';
import { daysLate, landedLateness, slipDay, slipDue, slipSum, slipText, type SlipBit, type SlipReader } from './slipWords';

const messages = (locale: Locale) => (locale === 'ar' ? ar : en);
export const healthPageWords = (locale: Locale): typeof en.healthPage => messages(locale).healthPage;

type Checks = typeof en.healthPage.checks;
export type HealthCheckKey = keyof Checks;
type Gender = 'masculine' | 'feminine';

/** A check as the server judged it, with what it counts. */
export interface HealthCheckSaid {
  key: HealthCheckKey;
  state: 'fine' | 'attention' | 'late' | 'no_data';
  count: number;
  items: readonly {
    name: string;
    date?: string | null;
    /** The contract's clause that sets it. */
    source?: string | null;
    /** The day off a contract date falls on, `date` being the working day before it. */
    off?: OffDay;
    other?: { date: string; source: string | null } | null;
    expected?: string | null;
    late?: true;
    owners?: readonly { name: string; confidence: 'sure' | 'likely' | 'at_risk' | 'will_miss'; on: string }[];
    waitingFor?: { name: string; since: string } | null;
    reasons?: readonly string[];
    gap?: 'none' | 'two';
    issue?: 'no_owner' | 'past_review';
    lacks?: readonly ('owner' | 'response' | 'review_date' | 'review' | 'retrospective')[];
    amountMinor?: bigint;
    likely?: string | null;
    due?: string | null;
    count?: number;
    limit?: number;
    number?: number;
  }[];
}
type Item = HealthCheckSaid['items'][number];
type Standing = HealthCheckSaid['state'];

export interface HealthAt extends SlipReader {
  /** A project that is closing or closed has nothing more to set, so nothing is said to be missing "yet". */
  running: boolean;
  money: { currency: string; digits: number };
  /** Why the finish can't be measured, for the check of the finish that has no data. */
  finish: keyof Checks['finish_after_contract']['none'];
}

const opening = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** A name typed as a sentence loses its full stop inside a line. */
const own = (locale: Locale, name: string) => isolateName(locale, asHeading(name));
const yet = (at: HealthAt, words: string, params: Record<string, string> = {}) => interpolate(words, { yet: at.running ? healthPageWords(at.locale).yet : '', ...params });

/** What each check counts, in the gender Arabic gives it. */
const FEMININE: readonly HealthCheckKey[] = ['sprints_unrecorded', 'critical_at_risk', 'dependencies_late', 'payments_overdue', 'unassigned', 'issues'];
/** What the second count of a sentence counts: "one is late, and two more are at risk". */
const counted = (at: HealthAt, key: HealthCheckKey, plural: Plural, n: number, params: Record<string, string> = {}): string => {
  const gender: Gender = FEMININE.includes(key) ? 'feminine' : 'masculine';
  // Ten is said as a word in Arabic, where the noun it counts stands after it.
  const ten = at.locale === 'ar' && n === 10 ? { masculine: 'عشرة', feminine: 'عشر' }[gender] : null;
  return opening(pluralise(at.locale, plural, n, { word: ten ?? secondCount(at.locale, n, gender), ...params }));
};

/** A sentence with its red part: what stands where `{slot}` does. */
function around(sentence: string, slot: string, late: string): SlipBit[] {
  const [before = '', after = ''] = sentence.split(`{${slot}}`);
  return [{ words: before }, { words: late, strong: true, late: true }, { words: after }].filter((bit) => bit.words !== '');
}

/* ---------------------------------------------------------------- the top of the page */

/**
 * The page's large thing, over the areas: how many have anything recorded to judge by (`judged`), and how many have something
 * recorded for every measure (`whole`). Only of these is it known that they are on track.
 */
export function healthHeadline(at: HeadlineAt, areas: { of: number; troubled: number; judged: number; whole: number }): HeadlineSaid {
  if (areas.troubled) return headlines.health.some(at, { n: areas.troubled, of: areas.of });
  if (areas.whole === areas.of) return headlines.health.all(at);
  if (areas.whole * 2 > areas.of) return headlines.health.most(at, { n: areas.whole, of: areas.of });
  return areas.judged * 2 > areas.of ? headlines.health.soFar(at) : headlines.health.early(at);
}

/** An area always has two measures or more. How they stand, in one line under its marks: "1 of 5 measures missed, 2 to watch". */
export function healthMeasured(locale: Locale, states: readonly Standing[]): string {
  const w = healthPageWords(locale).measured;
  const n = (state: Standing) => states.filter((one) => one === state).length;
  const [missed, watch, fine] = [n('late'), n('attention'), n('fine')];
  const params = { total: formatNumber(locale, states.length) };
  if (missed) {
    const said = pluralise(locale, w.missed, missed, params);
    return watch ? pluralise(locale, w.also, watch, { missed: said }) : said;
  }
  if (watch) return pluralise(locale, w.watch, watch, params);
  if (!fine) return w.none;
  if (fine < states.length) return pluralise(locale, w.fineOf, fine, params);
  return fine === 2 ? w.both : interpolate(w.fine, params);
}

/** What the work on the longest chain holds: go-live, or the end of the work while none of it leads there. */
const heldBy = (at: HealthAt): { end: string } => {
  const { end } = healthPageWords(at.locale).checks.critical_at_risk;
  return { end: at.finish === 'unlinked' ? end.work : end.goLive };
};

/** An area's one reason, short; what is late or over in it is red. */
export function healthWhy(at: HealthAt, lead: HealthCheckSaid): SlipBit[] {
  const { checks: c } = healthPageWords(at.locale);
  const [first] = lead.items;
  switch (lead.key) {
    case 'finish_after_contract':
      return first?.expected && first.date ? around(c.finish_after_contract.why, 'late', finishLate(at, first)) : [{ words: c.finish_after_contract.whySlow }];
    case 'forecast_over':
      return around(c.forecast_over.why, 'over', overBudget(at, first));
    case 'parties_quiet':
      if (lead.count !== 1 || !first) break;
      return [{ words: first.date ? interpolate(c.parties_quiet.whySince, { name: own(at.locale, first.name), date: slipDay(at, first.date) }) : yet(at, c.parties_quiet.whyNever, { name: own(at.locale, first.name) }) }];
    case 'assumptions_unverified':
      if (lead.items.every((item) => item.date)) break;
      return [{ words: pluralise(at.locale, c.assumptions_unverified.whyUndated, lead.count) }];
    case 'critical_at_risk':
    case 'owed_to_client_at_risk': {
      const late = lead.items.filter((item) => item.late).length;
      return [late ? { words: pluralise(at.locale, c[lead.key].why, late, heldBy(at)), strong: true, late: true } : { words: pluralise(at.locale, c[lead.key].whyRisk, lead.count, heldBy(at)) }];
    }
  }
  const said = pluralise(at.locale, (c[lead.key] as { why: Plural }).why, lead.count);
  return [lead.state === 'late' ? { words: said, strong: true, late: true } : { words: said }];
}

/** An area's one reason where it is a number: the number in digits, what it counts, and what it rests on. */
export interface HealthFigure {
  figure: string;
  /** The currency, where it is a sum. */
  unit?: string;
  words: string;
  note?: string;
  late: boolean;
}

/** The same reason as `healthWhy` gives, for a large figure; null where it is said in words alone, as one and two are in Arabic. */
export function healthWhyFigure(at: HealthAt, lead: HealthCheckSaid | null): HealthFigure | null {
  if (!lead) return null;
  const { figure: w } = healthPageWords(at.locale);
  const [first] = lead.items;
  if (lead.key === 'forecast_over') {
    const { currency, digits } = at.money;
    // Without its small change, as every sentence of the page has it.
    const over = first?.amountMinor ?? 0n;
    const figure = budgetAmounts(at.locale, digits, [])(over);
    return { figure, unit: currencyName(at.locale, currency, figure), words: w.over, note: w.costs, late: true };
  }
  if (lead.key === 'finish_after_contract' && first?.expected && first.date) {
    const days = daysLate(first.date, first.expected);
    return at.locale === 'ar' && days < 3 ? null : { figure: formatNumber(at.locale, days), words: pluralise(at.locale, w.days, days), note: w.pace, late: true };
  }
  const why = healthWhy(at, lead);
  const [figure, said] = [/^\d+(?= )/.exec(slipText(why))?.[0], slipText(why)];
  return figure ? { figure, words: said.slice(figure.length + 1), late: why.some(({ late }) => late) } : null;
}

const finishLate = (at: HealthAt, item: Item) => landedLateness(at.locale, item.expected!, { on: item.date! });
/** "SAR 308,654 over", as the page says what a budget is passed by. */
const overSum = (at: HealthAt, minor: bigint): string => interpolate(healthPageWords(at.locale).money.over, { amount: slipSum(at.locale, minor, at.money.digits, at.money.currency) });
const overBudget = (at: HealthAt, item: Item | undefined) => overSum(at, item?.amountMinor ?? 0n);

/* ---------------------------------------------------------------- a check, in words */

/** What the finish is forecast to be, where the check of the finish is fine: its key date's name, and the day. */
export interface HealthFinish {
  name: string | null;
  on: string | null;
}

/** What was checked and how it stands, as a line of its own. `missed` is how many contract dates are missed already, so that the others are said as "more"; `unlinked`, that some have no work before them, which is why nothing is said of those that would land late. */
export function healthCheckSaid(at: HealthAt, check: HealthCheckSaid, { missed = 0, unlinked = false, finish = null }: { missed?: number; unlinked?: boolean; finish?: HealthFinish | null } = {}): SlipBit[] {
  const c = healthPageWords(at.locale).checks;
  const w = c[check.key];
  const [first] = check.items;
  if (check.key === 'finish_after_contract') return finishSaid(at, check.state, first, finish);
  if (check.state === 'no_data' && check.key === 'dates_expected_missed' && unlinked) return [{ words: c.dates_expected_missed.untold }];
  if (check.state === 'no_data') return [{ words: yet(at, w.none as string, heldBy(at)) }];
  if (check.state === 'fine') return [{ words: interpolate(w.fine, heldBy(at)) }];
  const say = (plural: Plural, n = check.count, params = {}) => counted(at, check.key, plural, n, { ...heldBy(at), ...params });
  switch (check.key) {
    case 'forecast_over':
      return around(c.forecast_over.bad, 'over', overBudget(at, first));
    case 'dates_expected_missed':
      return [{ words: say(missed ? c.dates_expected_missed.more : c.dates_expected_missed.bad) }];
    case 'critical_at_risk':
    case 'owed_to_client_at_risk': {
      const { bad, late, both } = c[check.key];
      const past = check.items.filter((item) => item.late).length;
      const rest = check.count - past;
      if (!past) return [{ words: say(bad) }];
      const first = say(late, past);
      return [{ words: rest ? say(both, rest, { late: first }) : first }];
    }
    case 'risks_incomplete':
      return [{ words: say(check.items.every((item) => item.lacks?.join() === 'review_date') ? c.risks_incomplete.review : c.risks_incomplete.bad) }];
    case 'assumptions_unverified':
      return [{ words: say(check.items.every((item) => item.date) ? c.assumptions_unverified.bad : c.assumptions_unverified.undated) }];
    case 'parties_quiet':
      if (check.count !== 1 || !first) return [{ words: say(c.parties_quiet.bad) }];
      return [{ words: first.date ? interpolate(c.parties_quiet.since, { name: own(at.locale, first.name), date: slipDay(at, first.date) }) : yet(at, c.parties_quiet.never, { name: own(at.locale, first.name) }) }];
    default:
      return [{ words: say((w as { bad: Plural }).bad) }];
  }
}

function finishSaid(at: HealthAt, state: Standing, item: Item | undefined, finish: HealthFinish | null): SlipBit[] {
  const w = healthPageWords(at.locale).checks.finish_after_contract;
  if (state === 'no_data' || (state === 'fine' && !finish?.on)) return [{ words: yet(at, w.none[at.finish]) }];
  if (state === 'fine') return [{ words: finish!.name ? interpolate(w.fine, { name: own(at.locale, finish!.name), date: slipDay(at, finish!.on!) }) : interpolate(w.fineFinish, { date: slipDay(at, finish!.on!) }) }];
  if (!item?.expected || !item.date) return [{ words: w.slow }];
  const named = { name: own(at.locale, item.name), date: slipDay(at, item.expected), late: '{late}' };
  return around(interpolate(item.name ? w.bad : w.badFinish, named), 'late', finishLate(at, item));
}

/**
 * What an open area is headed by: what is wrong in it, what the money or the week comes to, or that it is in order. That can be
 * known only where something is recorded for each of its measures: `silent` are those with nothing, and it says so of them.
 */
export function healthTitle(at: HealthAt, domain: RingDomainWord, lead: HealthCheckSaid | null, { missed = 0, silent = [] }: { missed?: number; silent?: readonly HealthCheckSaid[] } = {}): string {
  const w = healthPageWords(at.locale);
  if (!lead) {
    if (domain === 'schedule' && at.finish === 'unlinked') return unlinkedWords(at.locale).title;
    if (!silent.length) return w.inOrder[domain];
    return silent.length === 1 ? slipText(healthCheckSaid(at, silent[0]!)) : counted(at, 'dates_missed', w.silent, silent.length, { yet: at.running ? w.yet : '' });
  }
  return lead.key === 'over_capacity' ? counted(at, lead.key, w.checks.over_capacity.title, lead.count) : slipText(healthCheckSaid(at, lead, { missed }));
}

/** "Six contract dates land late", over those that are missed and those that will be. */
export const healthDatesTitle = (at: HealthAt, n: number): string => counted(at, 'dates_missed', healthPageWords(at.locale).dates.title, n);

/** The heading over what the work cost: how much more than the work done was planned to. */
export const healthMoneyTitle = (at: HealthAt, moreMinor: bigint): string => interpolate(healthPageWords(at.locale).money.title, { amount: slipSum(at.locale, moreMinor, at.money.digits, at.money.currency) });

/** The one act that helps a check most: "Check the first one". */
export function healthAsk(locale: Locale, check: HealthCheckSaid): string {
  const { ask } = healthPageWords(locale).checks[check.key];
  if (typeof ask !== 'string') return pluralise(locale, ask, check.count);
  return interpolate(ask, { name: own(locale, check.items[0]?.name ?? '') });
}

/* ---------------------------------------------------------------- what is wrong, record by record */

/** One thing a check counts: its name, what is wrong with it, its date where it has one, and how late that is. */
export interface HealthRowSaid {
  name: string;
  note: string | null;
  on: string | null;
  /** The contract's own day, where that is a day off and `on` the working day before it. */
  off?: OffDay;
  late: string | null;
  /** It should have a date and has none. */
  undated?: true;
}

export function healthRow(at: HealthAt, check: HealthCheckSaid, item: Item): HealthRowSaid {
  const { locale } = at;
  const w = healthPageWords(locale).row;
  const row = (note: string | null, on: string | null = null, more: Partial<HealthRowSaid> = {}): HealthRowSaid => ({ name: item.name, note, on, ...(on && item.off ? { off: item.off } : {}), late: null, ...more });
  const past = (note: string | null, due = item.date ?? null) => row(note, due, { late: due && due < at.today ? landedLateness(locale, at.today, { on: due, or: item.other?.date ?? null }) : null });
  const sum = () => slipSum(locale, item.amountMinor ?? 0n, at.money.digits, at.money.currency);
  switch (check.key) {
    case 'decisions_late':
      return past(item.waitingFor ? interpolate(w.decideWaits, { name: personName(locale, item.waitingFor.name), date: slipDay(at, item.waitingFor.since) }) : w.decide);
    case 'requests_late':
      return past(w.assess);
    case 'dependencies_late':
      return past(w.needed);
    case 'duties_late':
    case 'dates_missed':
      return past(item.source ? isolateName(locale, item.source) : w.due);
    case 'dates_expected_missed':
    case 'dates_unlinked':
    case 'finish_after_contract':
      return row(item.source ? isolateName(locale, item.source) : null, item.date ?? null);
    case 'reports_late':
      return past(w.due);
    case 'risks_past_review':
      return past(w.review);
    case 'assumptions_unverified':
      return item.date ? past(w.check) : row(w.noCheck, null, { undated: true });
    case 'issues':
      return item.issue === 'past_review' ? past(w.review) : row(w.noOwner, item.date ?? null);
    case 'payments_overdue':
      return past(interpolate(w.sum, { amount: sum() }));
    case 'acceptances_unbilled':
      return row(w.accepted, item.date ?? null);
    case 'critical_at_risk':
      return past(ownersSay(at, item));
    case 'owed_to_client_at_risk':
      // How late it is says that it is past its date.
      return item.late ? past(joinedReasons(locale, item, 'overdue') || null) : row(joinedReasons(locale, item));
    case 'risks_incomplete': {
      const lacks = (item.lacks ?? []).flatMap((lack) => (lack in w.lack ? [w.lack[lack as keyof typeof w.lack]] : []));
      const review = item.lacks?.includes('review_date') ?? false;
      return row(interpolate(w.lacks, { what: lacks.length > 1 ? `${lacks.slice(0, -1).join(w.lackJoin)}${w.lackLast}${lacks.at(-1)!}` : (lacks[0] ?? '') }), null, review ? { undated: true } : {});
    }
    case 'parties_quiet':
      return row(item.date ? interpolate(w.lastWord, { date: slipDay(at, item.date) }) : yet(at, w.noWord));
    case 'lines_over':
      return row(null, null, { late: interpolate(w.over, { amount: sum() }) });
    case 'accountability':
      return row(item.gap === 'two' ? w.twoPeople : w.nobody);
    case 'columns_over_limit':
      return { ...row(interpolate(w.limit, { count: formatNumber(locale, item.count ?? 0), limit: formatNumber(locale, item.limit ?? 0) })), name: columnName(locale, item.name) };
    case 'sprints_unrecorded': {
      const [review, retrospective] = [item.lacks?.includes('review'), item.lacks?.includes('retrospective')];
      return { ...row(review && retrospective ? w.neither : review ? w.noReview : w.noRetrospective), name: sprintName(locale, item.number ?? 0) };
    }
    case 'releases_after_due':
      return row(interpolate(item.likely ? w.releaseLikely : w.releaseNothing, { likely: item.likely ? slipDay(at, item.likely) : '', due: slipDue(at, { on: item.due!, off: item.off }) }));
    case 'changes_unsent':
      return row(w.unsent);
    case 'no_criteria':
      return row(null);
    case 'checks_not_passed':
      return row(w.notPassed);
    case 'items_unanswered':
      return row(w.unanswered);
    case 'items_without_criteria':
      return row(w.noCriteria);
    case 'parties_unreached':
      return row(w.noMessage);
    case 'unassigned':
      return row(w.unassigned);
    case 'forecast_over':
    case 'over_capacity':
    case 'engagement_gaps':
      return row(null);
  }
}

/** The columns a board starts with are named in the reader's language; one the team renamed keeps its name. */
const columnName = (locale: Locale, name: string): string => {
  const preset = (['to_do', 'in_progress', 'in_review', 'done'] as const).find((key) => key === name);
  return preset ? defaultColumnName(locale, preset) : name;
};

/** "Tariq Mansour said on 4 March that it is at risk", from whoever sees it worst; null when nobody said so. */
function ownersSay(at: HealthAt, item: Item): string | null {
  const w = healthPageWords(at.locale).row;
  const owners = item.owners ?? [];
  const miss = owners.filter((owner) => owner.confidence === 'will_miss');
  const saying = miss.length ? miss : owners;
  const last = saying.map((owner) => owner.on).sort().at(-1);
  return last ? interpolate(miss.length ? w.willMiss : w.said, { name: joinList(at.locale, saying.map((owner) => personName(at.locale, owner.name))), date: slipDay(at, last) }) : null;
}

const joinedReasons = (locale: Locale, item: Item, said?: string): string => {
  const { riskReasons } = messages(locale);
  const others = (item.reasons ?? []).filter((reason) => reason !== said).map((reason) => (reason in riskReasons ? riskReasons[reason as keyof typeof riskReasons] : reason));
  return others.map((words, i) => (i ? words.charAt(0).toLowerCase() + words.slice(1) : words)).join(locale === 'ar' ? '، ' : '; ');
};

/* ---------------------------------------------------------------- the finish */

/** Days of work as they were counted: to the half day, and hours beyond it to two places. */
export const workDays = (locale: Locale, n: number): string => new Intl.NumberFormat(intlTag(locale), { maximumFractionDigits: 2 }).format(n);

/** The sum of the finish: "142 × 50 ÷ 36.5 = 194.5 working days", as its terms and what it comes to. Null when the work has kept to its plan, which leaves nothing to stretch. */
export function finishSum(locale: Locale, of: { remaining: number; planned: number; done: number }): { terms: string; comes: string } | null {
  if (!of.remaining || of.done >= of.planned || of.done <= 0) return null;
  const n = (value: number) => workDays(locale, value);
  const comes = (of.remaining * of.planned) / of.done;
  return { terms: `${n(of.remaining)} × ${n(of.planned)} ÷ ${n(of.done)}`, comes: interpolate(pluralise(locale, messages(locale).reporting.phrases.workingDays, comes, { count: '{count}' }), { count: new Intl.NumberFormat(intlTag(locale), { maximumFractionDigits: 1 }).format(comes) }) };
}

/** What the sum rests on and where it ends: "142 working days of work remain, and 36.5 of the 50 planned by today are done. That is 195 working days from today, to 8 December, 99 days late." */
export function finishTold(at: SlipReader, of: { remaining: number; planned: number; done: number; needed: number; on: string; due: string | null }): SlipBit[] {
  const { locale } = at;
  const w = healthPageWords(locale).finish;
  const kept = of.done >= of.planned;
  const first = interpolate(kept ? w.kept : w.done, { left: pluralise(locale, w.left, of.remaining), done: workDays(locale, of.done), planned: workDays(locale, of.planned) });
  const date = slipDay(at, of.on);
  if (!of.due) return [{ words: `${first} ${pluralise(locale, w.takesOnly, of.needed, { date })}` }];
  const late = of.on > of.due;
  const stands = late ? landedLateness(locale, of.on, { on: of.due }) : w.inTime;
  const said = `${first} ${kept && late ? `${w.keptLate} ` : ''}${pluralise(locale, w.takes, of.needed, { date, stands: '{stands}' })}`;
  return late ? around(said, 'stands', stands) : [{ words: said.replace('{stands}', stands) }];
}

/** A day with how it stands to the contract: "26 September, 26 days late". */
export function finishDay(at: SlipReader, on: string, due: string | null): SlipBit[] {
  if (!due) return [{ words: slipDay(at, on) }];
  const comma = at.locale === 'ar' ? '، ' : ', ';
  const late = on > due;
  return [{ words: `${slipDay(at, on)}${comma}` }, { words: late ? landedLateness(at.locale, on, { on: due }) : healthPageWords(at.locale).finish.inTime, ...(late ? { strong: true, late: true } : {}) }];
}

/** How a release's likely date comes about: at what its last sprints did, or its last weeks. Null where it has none. */
export function finishRelease(at: SlipReader, release: ReleaseForWords & { flow?: { perWeek: number | null } }): string | null {
  const w = healthPageWords(at.locale).finish;
  const { flow } = release;
  const average = flow ? flow.perWeek : release.perSprint;
  if (release.case !== 'forecast' || !release.likely || average === null) return null;
  return interpolate(flow ? w.releaseFlow : w.release, { release: own(at.locale, releaseNameOf(at.locale, release)), date: slipDay(at, release.likely), average: workPhrase(at.locale, flow ? 'items' : release.unit, average, 'of') });
}

/** What the days left beside the releases are counted at: the pace of the work done step by step, with what it comes from, and what stays as planned while it is too early to measure. */
export function finishSteps(locale: Locale, { pace, agile }: { pace: { doneDays: number; plannedDays: number; value: number } | null; agile: AgileForWords }): string[] {
  const w = healthPageWords(locale).finish;
  const early = earlyReasons(locale, agile);
  return [
    ...(early.releases ? [`${w.releasePlanned} ${early.releases}`] : []),
    ...(pace ? [pace.value < 1 ? interpolate(w.step, { pace: paceText(locale, pace.value), done: workDays(locale, pace.doneDays), planned: workDays(locale, pace.plannedDays) }) : w.stepKept] : []),
    ...(early.pace ? [`${w.stepPlanned} ${early.pace}`] : []),
  ];
}

/** Where a release stands: the day it is likely against the day it is due, the day it was delivered, or why it has no likely day. */
export function releaseStands(at: SlipReader, release: Pick<ReleaseForWords, 'case' | 'likely' | 'deliveredOn'>, due: string): SlipBit[] {
  const w = healthPageWords(at.locale).releases;
  if (release.deliveredOn) return [{ words: interpolate(w.delivered, { date: slipDay(at, release.deliveredOn) }) }];
  if (release.likely) {
    const late = daysLate(due, release.likely);
    return [
      { words: `${interpolate(w.likely, { date: slipDay(at, release.likely) })}${at.locale === 'ar' ? '، ' : ', '}` },
      late > 0 ? { words: landedLateness(at.locale, release.likely, { on: due }), strong: true, late: true } : { words: late ? pluralise(at.locale, w.before, -late) : w.onDue },
    ];
  }
  return [{ words: release.case === 'too_early' ? w.early : w.nothing }];
}

/** How its likely day stands to the day it was planned for, where that is not the day it is due, and how much of it is done. */
export function releaseSoFar(at: SlipReader, { done, scope, unit, plannedOn, likely }: Pick<ReleaseForWords, 'done' | 'scope' | 'unit' | 'plannedOn' | 'likely'>, due: string): string[] {
  const w = healthPageWords(at.locale).releases;
  const date = plannedOn && plannedOn !== due ? slipDay(at, plannedOn) : null;
  const after = plannedOn && likely ? daysLate(plannedOn, likely) : 0;
  const planned = !date ? null : after ? pluralise(at.locale, after > 0 ? w.plannedAfter : w.plannedBefore, Math.abs(after), { date }) : interpolate(w.planned, { date });
  return [...(planned ? [planned] : []), scope ? interpolate(w.done, { done: formatNumber(at.locale, done), scope: workPhrase(at.locale, unit, scope, 'of') }) : w.empty];
}

/** What a view still needs before it says anything: "Needs 8 stretches of four weeks; five have passed". */
export function earlySaid(locale: Locale, of: { have: number; need: number } & ({ what: 'chances' } | { what: 'past'; approach: OutsideView['approach'] })): string {
  const w = healthPageWords(locale).early;
  const words = of.what === 'chances' ? [w.chancesNone, w.chancesOne, w.chancesNeed] : [w.pastNone, w.pastOne, w.pastNeed];
  return interpolate(words[Math.min(of.have, 2)]!, { need: formatNumber(locale, of.need), word: secondCount(locale, of.have, of.what === 'chances' ? 'feminine' : 'masculine'), approach: of.what === 'past' ? messages(locale).foresight.approachRun[of.approach] : '' });
}

/* ---------------------------------------------------------------- the load */

/** "More work than days in three weeks, up to 8 days for 5 in the week of 8 March". Null when no week holds more than its days. */
export function overWeeks(at: SlipReader, weeks: number, worst: { days: number; line: number; starts: string } | null): string | null {
  if (!worst || !weeks) return null;
  const { locale } = at;
  const w = healthPageWords(locale).load;
  return pluralise(locale, w.over, weeks, { word: secondCount(locale, weeks, 'masculine'), days: daysOf(locale, worst.days), line: workDays(locale, worst.line), date: slipDay(at, worst.starts) });
}

/** "8 days", "4.5 days": Arabic counts a part of a day after the whole form. */
const daysOf = (locale: Locale, n: number): string => {
  const w = healthPageWords(locale).load.days;
  return Number.isInteger(n) ? pluralise(locale, w, n) : interpolate(w.other, { count: workDays(locale, n) });
};

/** "Sat 6 Mar", as a week is named over its column. */
export const weekOver = (locale: Locale, starts: string): string => formatDate(locale, starts, 'short').replaceAll(' ', '\u00a0');
