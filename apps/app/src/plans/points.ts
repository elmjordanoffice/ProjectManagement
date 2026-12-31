/** The second opinion's points as cards beside a plan's words: which stand together, what each one asks for, and which come first. */
import { BLANK, isGapCheck, type PlanContent, type PlanKind, type PlanCheckCode, sectionsIn, type SectionValue } from '@almodeer/domain';
import type { PlanPage, Point } from './data';

/** What settles it: its ready words added, its number put right or kept, its gap filled, its date moved, or its words changed. */
export type PointAsk = 'words' | 'number' | 'gap' | 'register' | 'date' | 'change';

export interface PointCard {
  id: string;
  points: readonly Point[];
  asks: PointAsk;
  section: string;
  /** The line it is about, where it is about one. */
  entryId: string | null;
  code: PlanCheckCode | null;
  open: number;
}

const DATES: readonly PlanCheckCode[] = ['milestone_late', 'release_late'];

/** Whether a line can be added to the section as it is. */
const takesLines = (value: SectionValue | undefined) => value?.block === 'list' || value?.block === 'text';

function asksFor(point: Point, content: PlanContent, fromRegister: boolean): PointAsk {
  if (fromRegister) return 'register';
  if (point.code === 'number_not_in_sources') return 'number';
  if (point.code && DATES.includes(point.code)) return 'date';
  if (point.code && isGapCheck(point.code)) return 'gap';
  // A card asks for one figure. Words with more than one missing are written by hand.
  return point.words && point.words.split(BLANK).length <= 2 && takesLines(content.sections[point.section]) ? 'words' : 'change';
}

/** Where an entry stands in its section, so the cards come in the sheet's own order. A point about the whole section comes first. */
function placeOf(value: SectionValue | undefined, entryId: string | null): number {
  if (!value || !entryId || value.block === 'text') return -1;
  return (value.block === 'list' ? value.items : value.rows).findIndex((e) => e.id === entryId);
}

/** Checks of one kind in one section stand together. What Deputy says is a point of its own. */
export function pointCards(kind: PlanKind, content: PlanContent, points: readonly Point[], fromRegister: boolean): PointCard[] {
  const order = sectionsIn(kind, content).map((s) => s.key);
  const by = new Map<string, Point[]>();
  for (const p of points) {
    const together = p.code && p.code !== 'number_not_in_sources' && points.filter((q) => q.code === p.code && q.section === p.section).length > 1;
    const key = together ? `${p.section}.${p.code}` : p.id;
    by.set(key, [...(by.get(key) ?? []), p]);
  }
  return [...by].map(([id, of]): PointCard => {
    const first = of[0]!;
    return { id, points: of, asks: asksFor(first, content, fromRegister), section: first.section, entryId: of.length > 1 ? null : first.entryId, code: first.code, open: of.filter((p) => p.response === 'open').length };
  }).sort((a, b) => order.indexOf(a.section) - order.indexOf(b.section) || placeOf(content.sections[a.section], a.entryId) - placeOf(content.sections[b.section], b.entryId));
}

/** Whether what a note of a register's plan is about opens there by itself: a risk or a person has a place of its own. */
export const hasEntry = (kind: PlanKind, card: PointCard): boolean => (kind === 'risks' || kind === 'stakeholders') && !!card.entryId;

/** The one note that leads to the register as a whole, so the page doesn't say it on each of them. */
export const toRegister = (kind: PlanKind, cards: readonly PointCard[]): string | null => cards.find((c) => c.asks === 'register' && c.open > 0 && !hasEntry(kind, c))?.id ?? null;

/** Numbers as a sentence writes them, with the sign that belongs to them. A clause's own number isn't one of them. */
const NUMBER = /(?<![\d.])[\d٠-٩]+(?:[.,٫٬][\d٠-٩]+)*[%٪]?(?![\d.]*\d)/g;

/** The one number of a line, or null where it has none or more than one: then nothing can say which is meant. */
export function theNumber(text: string): string | null {
  const found = [...new Set(text.match(NUMBER) ?? [])];
  return found.length === 1 ? found[0]! : null;
}

/** Deputy's ready words round the gap that a person fills. */
export function roundBlank(words: string): { before: string; after: string } | null {
  const at = words.indexOf(BLANK);
  return at < 0 ? null : { before: words.slice(0, at), after: words.slice(at + BLANK.length) };
}

export const filledIn = (words: string, given: string): string => words.replace(BLANK, given.trim());

/** Points marked settled that nothing in the plan answers: the plan is letter for letter what the opinion read. A gap can't be one, since the server looks. */
export const promised = (points: readonly Point[], changedSince: boolean): Point[] =>
  changedSince ? [] : points.filter((p) => p.response === 'accepted' && !(p.origin === 'check' && isGapCheck(p.code)));

export type Acceptance = PlanPage['acceptance'][number];

const plain = (words: string) => words.trim().toLocaleLowerCase();

/** What the contract says of accepting this deliverable, then what it says of all of them. */
export function wordsFor(subject: string | null, acceptance: readonly Acceptance[]): Acceptance[] {
  const name = plain(subject ?? '');
  const fits = (a: Acceptance) => a.deliverable !== null && name !== '' && (plain(a.deliverable).includes(name) || name.includes(plain(a.deliverable)));
  return [...acceptance.filter(fits), ...acceptance.filter((a) => a.deliverable === null)];
}
