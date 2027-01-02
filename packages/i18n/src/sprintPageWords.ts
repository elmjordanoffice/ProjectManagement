/**
 * What Sprint, Flow, planning and the backlog say (docs/ui/pages/workbench.md sections 3 and 4). Points and items are counted in the app's one way, a
 * column and a sprint keep the name their team gave them, and everything somebody typed stands apart in an Arabic line.
 */
import { countPhrase, onTheWayText, sprintName, workPhrase, type CountUnitWord } from './agileWords';
import { formatNumber, interpolate, intlTag, pluralise, type Locale, type Plural } from './format';
import { flowAr } from './messages/flowAr';
import { flowEn } from './messages/flowEn';
import { agileAr } from './messages/agileAr';
import { agileEn } from './messages/agileEn';
import { backlogPageAr } from './messages/backlogPageAr';
import { backlogPageEn } from './messages/backlogPageEn';
import { planningPageAr } from './messages/planningPageAr';
import { planningPageEn } from './messages/planningPageEn';
import { sprintPageAr } from './messages/sprintPageAr';
import { sprintPageEn } from './messages/sprintPageEn';
import { firstName, isolateName, joinList, names as nameList, personName } from './names';
import { noBreak } from './reportingWords';
import { scheduleWords } from './scheduleWords';

type Preset = keyof typeof agileEn.board.columns;

export function sprintPageWords(locale: Locale, today: string) {
  const w: typeof sprintPageEn = locale === 'ar' ? sprintPageAr : sprintPageEn;
  const agile: typeof agileEn = locale === 'ar' ? agileAr : agileEn;
  const flow: typeof flowEn = locale === 'ar' ? flowAr : flowEn;
  const planning: typeof planningPageEn = locale === 'ar' ? planningPageAr : planningPageEn;
  const backlog: typeof backlogPageEn = locale === 'ar' ? backlogPageAr : backlogPageEn;
  const s = scheduleWords(locale, today);
  const n = (value: number) => formatNumber(locale, value);
  const count = (message: Plural, value: number, params?: Record<string, string | number>) => pluralise(locale, message, value, params);
  const fill = (text: string, params: Record<string, string | number>) => interpolate(text, params);
  const sprint = (of: { number: number; name: string | null }) => (of.name ? isolateName(locale, of.name) : noBreak(sprintName(locale, of.number)));
  const done = (text: { points: string; items: string }, unit: CountUnitWord, part: number, whole: number) => interpolate(text[unit], { done: n(part), total: countPhrase(locale, unit, whole, 'of') });
  return {
    ...w,
    planning,
    backlog,
    schedule: s,
    comma: s.comma,
    day: s.day,
    long: s.long,
    kinds: agile.kinds,
    flow,
    n,
    count,
    fill,
    /** A record's name inside a sentence. */
    named: (text: string, name: string, params: Record<string, string | number> = {}) => interpolate(text, { ...params, name: isolateName(locale, name) }),
    person: (text: string, name: string, params: Record<string, string | number> = {}) => interpolate(text, { ...params, name: personName(locale, name) }),
    /** Someone by the name they are called: "Record Reem’s answer". */
    first: (text: string, name: string) => interpolate(text, { name: personName(locale, firstName(name)) }),
    own: (name: string) => isolateName(locale, name),
    /** Whether a line for the day is the answer that there is nothing, in whichever language it was pressed. */
    isNothing: (line: string) => line === sprintPageEn.standup.nothing || line === sprintPageAr.standup.nothing,
    names: (list: readonly string[]) => nameList(locale, list),
    /** Parties in a sentence. Their names are longer than people's, so one may go on to the next line. */
    parties: (list: readonly string[]) => joinList(locale, list.map((name) => isolateName(locale, name))),
    join: (list: readonly string[]) => joinList(locale, list),
    /** "Sprint 4", or the name its team gave it. */
    sprint,
    of: (text: string, which: { number: number; name: string | null }, params: Record<string, string | number> = {}) => interpolate(text, { ...params, sprint: sprint(which) }),
    /** A column's own name, or its usual one. */
    column: ({ name, preset }: { name: string | null; preset: Preset | null }) => (name ? isolateName(locale, name) : preset ? agile.board.columns[preset] : ''),
    size: (unit: CountUnitWord, value: number) => countPhrase(locale, unit, value),
    /** The same phrase after a preposition: «بنقطتين». */
    whole: (unit: CountUnitWord, value: number) => countPhrase(locale, unit, value, 'of'),
    doneOf: done,
    /** What came into a sprint after its start, beside its count; null when nothing did. */
    onTheWay: (unit: CountUnitWord, added: number) => onTheWayText(locale, unit, added),
    /** The same two on a release's pages, where a clause of the contract can stand beside them: an item is «بند عمل» there. */
    workSize: (unit: CountUnitWord, value: number) => workPhrase(locale, unit, value),
    workDone: (unit: CountUnitWord, part: number, whole: number) => interpolate(w.tally[unit], { done: n(part), total: workPhrase(locale, unit, whole, 'of') }),
    /** A number of points or items and its counted phrase, for a sentence that takes one or the other. */
    amount: (text: { points: string; items: string }, unit: CountUnitWord, value: number, params: Record<string, string | number> = {}) => interpolate(text[unit], { ...params, n: n(value), count: countPhrase(locale, unit, value) }),
    /** The reader's own clock: when somebody answered. */
    time: (at: string) => new Intl.DateTimeFormat(intlTag(locale), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(at)),
    span: (from: string, to: string) => interpolate(w.dates, { from: s.day(from), to: s.day(to) }),
    /** How many days it still has: "2 working days to go", "its last day", or that they are over. */
    togo: (days: number | null, over: boolean) => (over ? w.ended : days === null ? '' : days <= 1 ? w.lastDay : count(w.toGo, days)),
    /** A column with a limit says it in words: "1 of 3 allowed". */
    held: (items: number, limit: number) => interpolate(items > limit ? w.board.held.over : items === limit ? w.board.held.at : w.board.held.under, { count: n(items), limit: n(limit) }),
    /** How many have answered, and never who hasn't. */
    heard: ({ asked, answered, toCome }: { asked: number; answered: number; toCome: number }) =>
      answered === 0 ? count(w.standup.none, asked) : toCome === 0 ? count(w.standup.in, asked) : interpolate(w.standup.some, { answered: n(answered), asked: countPhrase(locale, 'answers', asked, 'of') }),
  };
}

export type SprintPageWords = ReturnType<typeof sprintPageWords>;
