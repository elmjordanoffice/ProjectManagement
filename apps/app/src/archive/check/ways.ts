/** Where each check of the archive is settled: the paper it names, the task whose acceptance is missing, the page that holds the rest. */
import type { ArchiveCheck as Check } from '@almodeer/domain';
import { archivePageWords, interpolate, isolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import type { ArchiveCheck } from '../data';
import { registerHref } from '../../registers/registerHref';

export type CheckLine = ArchiveCheck['lines'][number];

export type WayTo = { key: string; words: string; /** What it settles, as a list of several calls it. */ name: string; /** Somebody typed the name. */ typed: boolean } & ({ is: 'page'; href: string } | { is: 'task'; id: string } | { is: 'signed'; id: string });

/** What a plan is called inside a sentence: the check holds only its kind. */
const planIn = (m: Messages, kind: string): string => m.planKindsInSentence[kind as keyof Messages['planKindsInSentence']] ?? kind;

/** A check with its plans called by their names, at the start of its sentence. */
export function namedLine(m: Messages, line: CheckLine): CheckLine {
  if (line.check !== 'plan_not_approved') return line;
  const started = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);
  return { ...line, items: line.items.map((i) => ({ ...i, label: started(planIn(m, i.label)) })) };
}

interface Of {
  locale: Locale;
  m: Messages;
  /** Where a paper is read, by its id: a report's page isn't a payment request's. */
  hrefOf: (id: string) => string;
}

export function waysOf({ locale, m, hrefOf }: Of, { check, items }: CheckLine): WayTo[] {
  const w = archivePageWords(locale).ways;
  const open = (name: string) => interpolate(w.open, { name: isolate(name) });
  const page = (href: string, words: string): WayTo[] => [{ key: check, is: 'page', href, words, name: words, typed: false }];
  const called = (i: CheckLine['items'][number]) => ({ key: i.id, name: i.label, typed: true });
  const ways: Record<Check, () => WayTo[]> = {
    contract_missing: () => page('/plan/documents?add=contract', w.contract),
    plan_not_approved: () => items.map((i) => ({ key: i.id, name: m.planKinds[i.label as keyof Messages['planKinds']] ?? i.label, typed: false, is: 'page', href: `/plan/plans/${i.label}`, words: interpolate(w.open, { name: planIn(m, i.label) }) })),
    acceptance_missing: () => items.map((i) => ({ ...called(i), is: 'task', id: i.id, words: open(i.label) })),
    final_payment_unclaimed: () => page('/plan/contract', w.payment),
    signed_copy_missing: () => items.map((i) => ({ ...called(i), is: 'signed', id: i.id, words: items.length > 1 ? interpolate(w.signedOf, { name: isolate(i.label) }) : w.signed })),
    outgoing_unsent: () => items.map((i) => ({ ...called(i), is: 'page', href: hrefOf(i.id), words: open(i.label) })),
    closure_report_missing: () => page('/report/reports', w.report),
    lessons_unconfirmed: () => page(registerHref('lessons', items.length === 1 ? items[0]!.id : undefined), w.lessons),
    // They wait in several registers, and the check doesn't say in which.
    drafts_left: () => [],
    items_open: () => items.map((i) => (i.kind === 'commitment' ? { ...called(i), is: 'task', id: i.id, words: open(i.label) } : { ...called(i), is: 'page', href: registerHref('raid', i.id), words: open(i.label) })),
  };
  return ways[check]();
}

/** The checks as the page tells them: what is open, what was left open with a reason, what is in place, and what there was nothing of. */
export function sorted(lines: readonly CheckLine[]): { open: CheckLine[]; answered: CheckLine[]; inPlace: CheckLine[]; none: CheckLine[] } {
  const of = (state: CheckLine['state']) => lines.filter((l) => l.state === state);
  return { open: of('gap'), answered: of('answered'), inPlace: of('in_place'), none: of('nothing') };
}

/** What is still not kept though nothing is open, in the page's first words: signed copies by their number, or how many things in all. */
export function leftWith(locale: Locale, answered: readonly CheckLine[]): string {
  const { but } = archivePageWords(locale);
  const [one, more] = answered;
  return one?.check === 'signed_copy_missing' && !more ? pluralise(locale, but.signed_copy_missing, one.items.length) : pluralise(locale, but.other, answered.length);
}
