/**
 * The dates that a contract writes, as its page shows them before anybody has read it (reading.written): which come next,
 * which have passed, and the name a date can be kept under. Their words are the contract's own.
 */
import type { AppRouterOutputs } from '@almodeer/server/router';
import { contractPageWords, interpolate, pluralise, type Locale } from '@almodeer/i18n';
import type { CalendarRowView } from '../living/data';
import type { ClauseAt } from './clauses';

export type Written = AppRouterOutputs['reading']['written'];
export type WrittenDay = Written['days'][number];
export type WrittenPlace = WrittenDay['places'][number];
/** A date that the contract leaves open, as it writes it: "05/06/2027", or what looks like a date and isn't read. */
export type OpenDate = Written['open'][number];

/** Those that nobody has said yet. */
export const waitingOf = ({ open }: Pick<Written, 'open'>): OpenDate[] => open.filter((d) => !d.on);

/** How many still wait, and that one answer settles all that can be read two ways, before anybody gives it. */
export function openWords(locale: Locale, waiting: readonly Pick<OpenDate, 'either'>[]): string[] {
  const w = contractPageWords(locale).written.open;
  const twoWays = waiting.filter((d) => d.either).length;
  const noDay = waiting.length - twoWays;
  const some = pluralise(locale, w.twoWays, twoWays);
  return [
    ...(twoWays ? [twoWays === 1 ? some : interpolate(twoWays === 2 ? w.settlesBoth : w.settlesAll, { some })] : []),
    ...(noDay ? [pluralise(locale, w.noDay, noDay)] : []),
  ].map((line) => `${line}.`);
}

/** How many dates it names: the days that are certain, and those that wait to be said. */
export const namedIn = (written: Pick<Written, 'days' | 'open'>): number => written.days.length + waitingOf(written).length;

/** Those still to come, the nearest first, and those that have passed, the latest first. */
export function byDay(days: readonly WrittenDay[], today: string): { coming: WrittenDay[]; passed: WrittenDay[] } {
  return { coming: days.filter((d) => d.on >= today), passed: days.filter((d) => d.on < today).reverse() };
}

/** The words a date stands in, as a clause that opens its card. */
export const wordsOf = (p: WrittenPlace): ClauseAt => ({ documentId: p.documentId, passageId: p.passageId, documentTitle: p.documentTitle, clause: p.clauseRef, quote: p.sentence });

/** The contract's own words for a date of the plan: one place for each day it gives, a day off among them that the plan has as the working day before. None where the contract never writes that day. */
export function provenBy(days: readonly WrittenDay[], { occurrence: o, sourceLabel }: Pick<CalendarRowView, 'occurrence' | 'sourceLabel'>): { on: string; at: ClauseAt }[] {
  if (!o?.on) return [];
  const named = sourceLabel.kind === 'written' ? sourceLabel.source : null;
  const asked = o.candidates && o.candidates.length > 1 ? o.candidates.map((c) => ({ on: c.date, named: c.clause })) : [{ on: o.off?.on ?? o.on, named }];
  return asked.flatMap(({ on, named: from }) => {
    const places = days.find((d) => d.on === on)?.places ?? [];
    const words = from?.split(/[^\p{L}\d.]+/u) ?? [];
    const place = places.find((p) => p.clauseRef && words.includes(p.clauseRef)) ?? places[0];
    return place ? [{ on, at: wordsOf(place) }] : [];
  });
}

/** What stands between a thing and its day, and says nothing of the thing: "is due on", "no later than", «في موعد أقصاه». */
const BETWEEN = [
  /[\s:،,;–—-]+$/u,
  /(?<![\p{L}\p{M}])(?:is|are|due|on|or|by|no|not|later|than|before|until|at|in|the|shall|will|must|take|takes|place|be|as|of|dated)$/iu,
  /(?<![\p{L}\p{M}])(?:في|بحلول|قبل|حتى|بتاريخ|يوم|موعد|موعده|موعدها|أقصاه|أقصاها|هو|هي|من|إلى)$/u,
];
/** Who has to do it, before what they have to do: "The Supplier shall deliver the app", «يلتزم المورّد بتسليم التطبيق». */
const DUTY = /^[^.;:]{1,80}?\s(?:shall|must|will|undertakes? to|agrees? to|is to|are to|has to|have to)\s+(?!not\b)/iu;
const DUTY_AR = /^(?:(?:يلتزم|تلتزم|يتعهد|تتعهد|يقوم|تقوم)\s+(?:الطرف\s+)?ال\S+\s+ب|(?:يجب\s+)?على\s+(?:الطرف\s+)?ال\S+\s+)(?!أن\s)(?=\p{L}{3})/u;
/** Where a sentence goes on to how, and has said what. */
const HOW = /\s*(?:[,،;(]|\s(?:in accordance with|as set out in|as described in|as defined in|pursuant to|including|وفق|وفقًا|وفقا|بما في ذلك|حسب)\s).*$/iu;
/** Longer than this, a sentence is no name. */
const LONGEST = 80;

/** What is to be done, or what it is done to: "Deliver the app", and "The app" of "The app shall be delivered". */
function dutyIn(name: string): string {
  const said = DUTY.exec(name)?.[0];
  if (!said) return name.replace(DUTY_AR, '');
  // "shall have the environment ready" is the environment, ready.
  const what = name.slice(said.length).replace(/^have\s+(?!been\b)/iu, '');
  if (/^(?:be|have been)\b/iu.test(what)) return said.replace(/\s\S+(?:\s+to)?\s+$/u, '');
  return what.charAt(0).toUpperCase() + what.slice(1);
}

/** What a sentence says is due on its date, where that is short enough to be a name. Empty where it isn't, and a person writes one. */
export function nameIn({ sentence, day }: Pick<WrittenPlace, 'sentence' | 'day'>): string {
  let name = sentence.slice(0, day[0]).trim();
  if (!name) name = sentence.slice(day[1]).replace(/^[\s:،,;.–—-]+/u, '').replace(/[\s.]+$/u, '');
  for (let was = ''; was !== name; ) {
    was = name;
    for (const words of BETWEEN) name = name.replace(words, '').trimEnd();
  }
  // Each only where two words are left at least: "This Agreement will start" isn't "Start".
  for (const shorter of [dutyIn, (whole: string) => whole.replace(HOW, '')]) {
    const said = shorter(name);
    if (/\S\s+\S/u.test(said)) name = said;
  }
  return name.length > LONGEST ? '' : name;
}
