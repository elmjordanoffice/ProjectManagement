import { calendarDaysBetween, type CallOwed } from '@almodeer/domain';
import { callDayWords, clauseLabel, dayWords, deliveryWords, opening, ownDay, partsWords, type Locale } from '@almodeer/i18n';

/** A list this long stands whole. A longer one keeps this many less one, and the rest are a press away. */
const WHOLE = 5;

/**
 * What stands on the page of a long list: the next three dates the contract sets and the last of them, which is where it
 * ends. Where the contract sets fewer, the soonest of the rest fill it. The order of the days is kept.
 */
export function shortOf(owed: readonly CallOwed[]): CallOwed[] {
  if (owed.length <= WHOLE) return [...owed];
  const most = WHOLE - 1;
  const contract = owed.filter((o) => o.from.kind === 'contract');
  const first = contract.length > most ? [...contract.slice(0, most - 1), contract.at(-1)!] : contract;
  const kept = new Set([...first, ...owed.filter((o) => !first.includes(o)).slice(0, most - first.length)]);
  return owed.filter((o) => kept.has(o));
}

/** The day a thing owed stands on, with its own day where that is a day off, or the two the contract holds, or none: among ourselves, what was delivered stands on the day it was. */
export const dayOf = (o: CallOwed): OwedDay => (o.delivered ? { on: o.delivered.on, or: null } : { on: o.on, or: o.other?.on ?? null, ...(o.off ? { off: o.off } : {}) });

export interface OwedDay {
  on: string | null;
  or: string | null;
  off?: CallOwed['off'];
}

/**
 * What is said under one thing owed: where its date comes from, and nothing about how late it is, since whoever owes it may
 * be reading along. `source` is a source of its own on the page and in brackets on paper.
 */
export function owedNote(locale: Locale, today: string, o: CallOwed): { words: string; source: string | null } {
  const say = callDayWords(locale, today);
  if (o.delivered) return { words: deliveryWords(locale, today, { ...o.delivered, daysAfter: 0 }).line, source: null };
  if (o.asked) return { words: say.deliveredOf(o.asked), source: null };
  // The column of days says already that it has none.
  if (o.on === null) return { words: '', source: null };
  if (o.from.kind === 'schedule' || o.from.kind === 'agreed') return { words: say[o.from.kind], source: null };
  if (o.from.kind === 'contract') return o.other ? { words: say.both, source: null } : { words: say.contract, source: o.from.source && clauseLabel(locale, o.from.source) };
  const { needed, source } = dayWords(locale, today);
  // Past its day it says the day, not how long it has been waited for.
  const words = o.on >= today ? needed(calendarDaysBetween(today, o.on)) : say.neededOn(o.on);
  return { words, source: o.label && dayWords(locale, today).fill(source.dependency, { label: o.label }) };
}

/**
 * The same on the sheet for a meeting on another day: a dependency says which one it is, since how many days it is to its
 * date would be wrong by then, and the date stands beside it.
 */
export function sheetNote(locale: Locale, today: string, o: CallOwed): { words: string; source: string | null } {
  if (o.on === null || o.from.kind !== 'register') return owedNote(locale, today, o);
  return { words: owedNote(locale, today, o).source ?? callDayWords(locale, today).neededOn(o.on), source: null };
}

/** One thing owed as a line on paper. */
export function owedOnPaper(locale: Locale, today: string, { o, on, or, off, words, source, who }: OwedDay & { o: Pick<CallOwed, 'name'>; words: string; source: string | null; who?: string | null }): { day: string; name: string; note: string } {
  const note = source ? `${words} (${source})` : words;
  return { day: on === null ? partsWords(locale).noDate : callDayWords(locale, today).dayOf(ownDay({ on, off }), or), name: o.name, note: [who, off && opening(dayWords(locale, today).soBy(off)), note].filter(Boolean).join('. ') };
}
