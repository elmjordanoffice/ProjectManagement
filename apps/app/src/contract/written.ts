/**
 * The dates that a contract writes, as its page shows them before anybody has read it (reading.written): which come next,
 * which have passed, and the name a date can be kept under. Their words are the contract's own.
 */
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { CalendarRowView } from '../living/data';
import type { ClauseAt } from './clauses';

export type Written = AppRouterOutputs['reading']['written'];
export type WrittenDay = Written['days'][number];
export type WrittenPlace = WrittenDay['places'][number];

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
  /(?<![\p{L}\p{M}])(?:is|are|due|on|by|no|not|later|than|before|until|at|in|the|shall|will|must|take|takes|place|be|as|of|dated)$/iu,
  /(?<![\p{L}\p{M}])(?:في|بحلول|قبل|حتى|بتاريخ|يوم|موعد|موعده|موعدها|أقصاه|أقصاها|هو|هي|من|إلى)$/u,
];
/** Longer than this, a sentence is no name. */
const LONGEST = 120;

/** What a sentence says is due on its date, where that is short enough to be a name. Empty where it isn't, and a person writes one. */
export function nameIn({ sentence, day }: Pick<WrittenPlace, 'sentence' | 'day'>): string {
  let name = sentence.slice(0, day[0]).trim();
  if (!name) name = sentence.slice(day[1]).replace(/^[\s:،,;.–—-]+/u, '').replace(/[\s.]+$/u, '');
  for (let was = ''; was !== name; ) {
    was = name;
    for (const words of BETWEEN) name = name.replace(words, '').trimEnd();
  }
  return name.length > LONGEST ? '' : name;
}
