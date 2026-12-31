/** What a closure pack's page works out from the pack it read: what its files are called, how late a thing was, what was asked for in all. Pure, so each is tested. */
import { dayNumber } from '@almodeer/charts';
import { interpolate, packItemShownName, paperNamed, type Locale } from '@almodeer/i18n';
import { closurePaperWords } from '@almodeer/i18n';
import type { FirstWords } from '../../documents/held';
import { changeCode } from '../../documents/held';
import type { ManagerPack } from '../data';

export type Sheet = ManagerPack['sheet'];
export type SheetItem = Sheet['items'][number];
export type SheetMilestone = Sheet['milestones'][number];
export type SheetPayment = NonNullable<Sheet['payments']>[number];
export type OpenLine = NonNullable<Sheet['open']>[number];
export type Covers = Readonly<Record<string, FirstWords | undefined>>;

/** "Closure pack", and its number from the second on. */
export const packName = (locale: Locale, number: number): string => {
  const w = closurePaperWords(locale).name;
  return number > 1 ? interpolate(w.many, { k: number }) : w.one;
};

const bare = (sentence: string) => sentence.replace(/[.\s]+$/, '');

/** What a file is called on the sheet: a payment request by its number, a change request by what it is for, anything else by its own title. */
export function itemName(locale: Locale, item: Pick<SheetItem, 'type' | 'title' | 'kind' | 'label'>, cover: FirstWords | undefined): string {
  if (item.type === 'outgoing' && item.kind === 'payment_request') return paperNamed(locale, { kind: item.kind, sequence: item.label, title: item.title });
  if (item.type === 'outgoing' && item.kind === 'change_request' && cover?.about) return `${changeCode(item.label)}: ${bare(cover.about)}`;
  return packItemShownName(locale, item);
}

/** A change request by its number alone, where a sentence names it: "The signed copy of CR-2 isn't here". */
export const shortName = (locale: Locale, item: Pick<SheetItem, 'type' | 'title' | 'kind' | 'label'>): string => (item.type === 'outgoing' && item.kind === 'change_request' ? changeCode(item.label) : itemName(locale, item, undefined));

/** Days from the day it was due to the day it was delivered: more than none is late, fewer is early. Nothing where a day is missing, or where the contract gives two and nobody has settled which it is late against. */
export const lateBy = (m: Pick<SheetMilestone, 'dueOn' | 'dueOr' | 'doneOn'>): number | null => (m.dueOn && !m.dueOr && m.doneOn ? dayNumber(m.doneOn) - dayNumber(m.dueOn) : null);

/** What is on the sheet of a part whose lines can be taken out, and what was taken out of it. Null where the pack has no such part. */
export function partOf<T extends { out: string | null }>(all: readonly T[] | null): { shown: T[]; out: T[]; there: boolean } {
  const shown = (all ?? []).filter((l) => l.out === null);
  return { shown, out: (all ?? []).filter((l) => l.out !== null), there: all !== null && (shown.length > 0 || all.length === 0) };
}

/** What was asked for in all, where more than one request in one currency can be added up. */
export function askedInAll(payments: readonly Pick<SheetPayment, 'amountMinor' | 'digits' | 'currency'>[]): { minor: string; digits: number; currency: string } | null {
  const [first, ...rest] = payments;
  if (!first || rest.length === 0 || rest.some((p) => p.currency !== first.currency || p.digits !== first.digits)) return null;
  return { minor: String(payments.reduce((sum, p) => sum + BigInt(p.amountMinor), 0n)), digits: first.digits, currency: first.currency };
}
