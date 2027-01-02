/**
 * The small words of work in sprints that the screens share (docs/delivery-and-agile.md sections 6.2,
 * 8.2, 9 and 13): a sprint's, a release's and a column's name in the reader's language when the team
 * named none, what the product owner answered, and the moves an item's menu offers.
 * Names a person typed are set apart from an Arabic sentence.
 */
import { estimateTenths, type BacklogMove } from '@almodeer/domain';
import { contractSource, countPhrase, defaultColumnName, interpolate, isolate, noBreak, refusalWords, releaseName, sprintName, type Locale, type Messages } from '@almodeer/i18n';

const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);

/**
 * "Sprint 4" in the reader's language, or the team's own name for it, set apart in an Arabic line. The
 * word and its number never part across two lines ("الدورة 4", "Sprint 4").
 */
export function sprintLabel(locale: Locale, s: { number: number; name: string | null }): string {
  return s.name ? own(locale, s.name) : noBreak(sprintName(locale, s.number));
}

/**
 * Where the contract sets a milestone's date, in the reader's language: "Clause 3.2", «البند 3.2», its
 * word and number kept on one line; any other source as the contract has it, set apart in an Arabic line.
 */
export function clauseLabel(locale: Locale, source: string): string {
  return noBreak(contractSource(locale, source));
}


/** "Release 1" in the reader's language, its word and number on one line, or the team's own name for it, set apart in an Arabic line. */
export function releaseLabel(locale: Locale, r: { number: number; name: string | null }): string {
  return r.name ? own(locale, r.name) : noBreak(releaseName(locale, r.number));
}

/** A column's name: the team's, set apart in an Arabic line, or its preset's in the reader's language. */
export function columnLabel(locale: Locale, c: { name: string | null; preset: 'to_do' | 'in_progress' | 'in_review' | 'done' | null }): string {
  if (c.name) return own(locale, c.name);
  return c.preset ? defaultColumnName(locale, c.preset) : '';
}

/**
 * An estimate chip's name, which says the number the chip shows: "3 points", «3 نقاط». Arabic says one
 * and two points without their number, «نقطة واحدة» and «نقطتان», so the chip's own "1" or "2" comes
 * first, as the chip shows it: a screen reader's user hears the words, and a voice-control user says what
 * they see. Not in brackets: a checker such as axe reads words in brackets as an aside, not as the name.
 */
export function estimateChipName(locale: Locale, estimate: number): string {
  const phrase = countPhrase(locale, 'points', estimate);
  return phrase.includes(String(estimate)) ? phrase : `${estimate} · ${phrase}`;
}

/**
 * The parties outside the team that read the backlog, the one most of it is shown to first, and whether they read all of it.
 * It is said once over the list, and a row says only that somebody does not see it, never that they do: a line that is
 * missing by mistake then hides nothing from the team and gives nothing away.
 */
export function seenBy(items: readonly { sharedWith: readonly string[] }[]): { parties: string[]; all: boolean } {
  const counts = new Map<string, number>();
  for (const party of items.flatMap((i) => i.sharedWith)) counts.set(party, (counts.get(party) ?? 0) + 1);
  return { parties: [...counts].sort((a, b) => b[1] - a[1]).map(([party]) => party), all: [...counts.values()].every((n) => n === items.length) };
}

export interface ItemAnswer {
  outcome: 'accepted' | 'returned';
  reason: string | null;
  productOwner: string;
  recordedBy: string | null;
}

/**
 * The product owner's answer in words, each name after a noun so no verb takes a gender from it:
 * "Accepted by Reem Khatib", "Accepted by Reem Khatib, as recorded by Layla Haddad", "Returned by Reem
 * Khatib: The card payment step is missing."
 */
export function answerText(locale: Locale, m: Messages, a: ItemAnswer): string {
  const b = m.agile.board;
  const name = own(locale, a.productOwner);
  if (a.outcome === 'returned') return interpolate(b.returnedBy, { name, reason: a.reason ?? '' });
  if (a.recordedBy) return interpolate(b.recordedAcceptance, { name, recorder: own(locale, a.recordedBy) });
  return interpolate(m.sprints.item.answer.acceptedBy, { name });
}

/** The moves an item's "⋯" menu offers at a place in its group: each that would move it, never one that would leave it where it is. */
export function movesAt(index: number, length: number): BacklogMove[] {
  const out: BacklogMove[] = [];
  if (index > 0) out.push('up');
  if (index < length - 1) out.push('down');
  if (index > 0) out.push('top');
  if (index < length - 1) out.push('bottom');
  return out;
}

/** Acceptance criteria as typed in a box, one on each line: blank lines dropped, 12 lines of 300 characters at most. */
export function criteriaLines(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .slice(0, 12)
    .map((l) => l.slice(0, 300));
}

/** Names as they were pasted, one on each line; of a sheet's rows only the first cell. */
export function linesOf(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.split('\t')[0]!.trim().slice(0, 300))
    .filter(Boolean);
}

/** An estimate as typed: a number from 0 to 100 with one decimal at most, or null when it is not one. */
export function parseEstimate(text: string): number | null {
  const n = Number(text.trim().replace(',', '.').replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)));
  if (text.trim() === '' || estimateTenths(n) === null) return null;
  return n;
}

/**
 * Why undoing a Jira import was refused, in the person's words (section 16.3): someone has worked on what
 * it brought in, it is undone already, it is not theirs to undo, or the request never reached the server.
 * `code` is the refusal's code (errorCode), null when no answer came back.
 */
export function jiraUndoRefusal(m: Messages, code: string | null): string {
  if (code === null) return m.common.errorBody;
  if (code === 'changedElsewhere' || code === 'CONFLICT') return m.jira.cannotUndo;
  if (code === 'alreadyUndone') return m.jira.alreadyUndone;
  if (code === 'notAllowed' || code === 'FORBIDDEN') return m.common.notAllowed;
  if (code === 'notFound' || code === 'NOT_FOUND') return m.common.notFound;
  return refusalWords(m, code) ?? m.jira.undoFailed;
}
