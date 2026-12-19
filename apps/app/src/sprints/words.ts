/**
 * The small words of work in sprints that the screens share (docs/delivery-and-agile.md sections 6.2,
 * 8.2, 9 and 13): a sprint's, a release's and a column's name in the reader's language when the team
 * named none, an item's estimate as the team's, what its card says, and the moves its "⋯" menu offers.
 * Names a person typed are set apart from an Arabic sentence.
 */
import { estimateTenths, type BacklogMove, type ColumnCategory } from '@almodeer/domain';
import { contractSource, countPhrase, defaultColumnName, interpolate, isolate, noBreak, releaseName, sprintName, type Locale, type Messages } from '@almodeer/i18n';
import type { StoneTone } from '../ui';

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

/** "Goal: {goal}", the team's own words set apart in an Arabic line, so they keep their own direction and stops. */
export function goalLine(locale: Locale, m: Messages, goal: string): string {
  return interpolate(m.agile.sprint.goal, { goal: own(locale, goal) });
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

/** The words on a column's switch on a phone: "In review 3/3", «قيد المراجعة · 1 من 3», or "To do 0" with no limit. */
export function switchLabel(
  locale: Locale,
  m: Messages,
  c: { name: string | null; preset: 'to_do' | 'in_progress' | 'in_review' | 'done' | null; count: number; limit: number | null },
): string {
  const name = columnLabel(locale, c);
  if (c.limit === null) return `${name} ${c.count}`;
  const against = c.count > c.limit ? 'over' : c.count === c.limit ? 'at' : 'under';
  return interpolate(m.agile.board.switch[against], { column: name, count: String(c.count), limit: String(c.limit) });
}

/** An item's estimate as the team's: "5 points", or "No estimate". */
export function estimateLabel(locale: Locale, m: Messages, estimate: number | null): string {
  return estimate === null ? m.sprints.backlog.row.noEstimate : countPhrase(locale, 'points', estimate);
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

/** What an item's card says beside its name, each in words with its tone: "Stuck" in amber, never colour alone. */
export function cardFlags(
  locale: Locale,
  m: Messages,
  item: { stuck: boolean; answer: { outcome: 'accepted' | 'returned' } | null; addedAfterStart: boolean; carriedFrom: number | null; status: ColumnCategory },
): { key: string; label: string; tone: StoneTone }[] {
  const b = m.agile.board;
  const out: { key: string; label: string; tone: StoneTone }[] = [];
  if (item.stuck && item.status !== 'done') out.push({ key: 'stuck', label: b.stuck, tone: 'amber' });
  if (item.answer?.outcome === 'returned' && item.status !== 'done') out.push({ key: 'returned', label: b.returned, tone: 'grey' });
  if (item.answer?.outcome === 'accepted') out.push({ key: 'accepted', label: b.accepted, tone: 'green' });
  if (item.addedAfterStart) out.push({ key: 'added', label: m.agile.sprint.addedAfterStart, tone: 'grey' });
  if (item.carriedFrom !== null) out.push({ key: 'carried', label: interpolate(m.agile.sprint.carriedOver, { number: String(item.carriedFrom) }), tone: 'grey' });
  return out;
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
  return m.jira.undoFailed;
}
