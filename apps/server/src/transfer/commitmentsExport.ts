/**
 * Commitments as a spreadsheet (UX-41), with exactly what the person sees on Commitments: the
 * team every commitment on the project, a client's or vendor's representative only the
 * commitments between their side and the team, grouped as their page groups them. Nothing about a
 * person is added that the page does not show: no scores and no counts of what anyone did.
 */
import { writeXlsx, type WriteSheet } from '@almodeer/documents';
import { hasSameOwners, isOwnCause, lowerConfidence, placeOf, type Commitment, type Confidence, type DayOff } from '@almodeer/domain';
import { contractDateText, deliveredText, deliveredToYouText, doneText, dueDayText, interpolate, messages, placeLabel, troubleLabel, troubleReason, waitsForText, whoWaitsText, type Locale } from '@almodeer/i18n';
import type { OwedByThem, OwedToThem } from '../commitments/party';
import type { PlanSnapshot } from '../plan/snapshot';

const join = (language: Locale, items: string[]) => items.filter(Boolean).join(language === 'ar' ? '، ' : ', ');
const date = (iso: string | null | undefined) => (iso ? { date: iso } : null);

/** An owner's answer; with none, that none was given, or that nobody who owns it has an account to give one. */
function says(language: Locale, confidence: Confidence | null, stale: boolean, canCheckIn = true): string {
  const m = messages(language);
  if (!confidence) return canCheckIn ? m.commitments.noCheckin : m.commitments.noAccount;
  return stale ? `${m.confidence[confidence]} · ${m.commitments.outOfDate}` : m.confidence[confidence];
}

/**
 * Every commitment the team sees, in the order of their due dates, each in the one place the pages count it
 * in (`placeOf`) with the reason they show; one delivered and waiting for its party says that in place of the
 * two, and nothing of what its owner answered before. `me`: the reader, whose own earlier work is told as theirs.
 */
export function teamCommitmentsSheet(snapshot: Pick<PlanSnapshot, 'people' | 'parties' | 'today'>, commitments: readonly Commitment[], language: Locale, me: string | null = null): WriteSheet {
  const m = messages(language);
  const c = m.transfer.commitmentColumns;
  const names = new Map(snapshot.people.map((p) => [p.id, p.name]));
  const parties = new Map(snapshot.parties.map((p) => [p.id, p.name]));
  const nameOf = (id: string) => names.get(id) ?? '';
  const accounts = new Set(snapshot.people.filter((p) => p.hasAccount).map((p) => p.id));
  const reason = (x: Commitment): string => {
    const owners = x.owners.map((o) => o.personId);
    return troubleReason(language, { ...x, heldUpBy: x.heldUpBy.map((h) => ({ ...h, owners: h.owners.map(nameOf).filter(Boolean), yours: isOwnCause(h, owners, me), sameOwners: hasSameOwners(h, owners) })) }) ?? '';
  };
  const rows = [...commitments]
    .sort((a, b) => a.due.localeCompare(b.due) || a.row - b.row)
    .map((x) => [
      x.row,
      x.name,
      join(language, x.owners.map((o) => nameOf(o.personId))),
      x.owedToPartyId ? (parties.get(x.owedToPartyId) ?? '') : '',
      date(x.due),
      // While the contract gives two dates, or one on a day off, the column holds the day the work is due by and this says so.
      x.otherDue || x.off ? contractDateText(language, { due: x.due, other: x.otherDue ? { date: x.otherDue } : null, off: x.off }, { start: true }) : m.commitments.dueSource[x.dueSource],
      date(x.finish),
      { percent: x.percentComplete / 100 },
      x.kept ? doneText(language, null) : x.delivered ? deliveredText(language, x.delivered, { party: x.owedToPartyId ? parties.get(x.owedToPartyId) : null }) : placeLabel(language, placeOf(x, snapshot.today)),
      date(x.doneOn),
      x.delivered ? '' : says(language, x.confidence, x.stale, x.owners.some((o) => accounts.has(o.personId))),
      x.delivered ? null : date(x.confidenceOn),
      x.delivered ? null : date(x.expectedOn),
      reason(x),
      join(language, x.waiting.map(nameOf)),
    ]);
  return {
    name: m.transfer.commitmentsSheet,
    rows: [[c.row, c.name, c.owners, c.owedTo, c.due, c.dueFrom, c.planned, c.percent, c.state, c.doneOn, c.says, c.saidOn, c.expected, c.reason, c.waiting], ...rows],
    widths: [6, 44, 28, 20, 13, 22, 13, 10, 12, 13, 22, 13, 13, 44, 28],
    rtl: language === 'ar',
  };
}

/** A row of their page, with the contract's own day where that is a day off, and the date each owner of their own work last said it will land. */
export type PartyCommitmentRow = (OwedToThem | (Omit<OwedByThem, 'owners'> & { owners: (OwedByThem['owners'][number] & { expectedOn: string | null })[] })) & { off?: DayOff };

const RELATIONS = ['owes', 'owed'] as const;

/**
 * A representative's own side only, in the two groups of their page and in its order. Their own work that cannot start yet waits, and is
 * never told as late; nor is what was delivered, nor anything owed to them. Each date says what it rests on: that it is the
 * contract's only where they can read its clause (`inContract`, by the task).
 */
export function partyCommitmentsSheet(rows: readonly PartyCommitmentRow[], language: Locale, today: string, inContract: ReadonlySet<string>): WriteSheet {
  const m = messages(language);
  const c = m.transfer.commitmentColumns;
  const ordered = RELATIONS.flatMap((relation) => rows.filter((r) => r.relation === relation));
  const body = ordered.map((r) => {
    const theirs = r.relation === 'owes' ? r : null;
    // The least sure owner speaks for a shared commitment, as on the page.
    const lowest = theirs?.owners.reduce<Confidence | null>((acc, o) => lowerConfidence(acc, o.confidence), null) ?? null;
    const speaker = theirs?.owners.find((o) => o.confidence === lowest) ?? null;
    const expected = theirs?.owners.map((o) => o.expectedOn).filter((d): d is string => d !== null).sort().pop() ?? null;
    // A delivery they were asked to answer; one they were not told of leaves the row open, and never late.
    const told = r.delivered ? deliveredToYouText(language, r.delivered, today) : null;
    const read = inContract.has(r.taskId);
    const both = r.due && r.otherDue ? { due: r.due, other: { date: r.otherDue } } : null;
    const stands = theirs?.overdue ? placeLabel(language, 'late') : troubleLabel(language, theirs?.waitsToStart ? 'waiting' : 'open');
    return [
      r.name,
      m.commitments.partyGroups[r.relation],
      theirs ? join(language, theirs.owners.map((o) => (o.partyName ? `${o.name} (${o.partyName})` : o.name))) : whoWaitsText(language, [], true),
      // Two dates of the contract are words, not a date to sort by: neither is agreed.
      both ? (read ? contractDateText(language, both, { start: true }) : interpolate(m.commitments.due, { date: dueDayText(language, both.due, both.other.date) })) : date(r.due),
      r.due === null ? '' : r.agreed ? m.commitments.dueSource.baseline : r.off ? contractDateText(language, { due: r.due, other: null, off: r.off }, { start: true }) : read ? m.commitments.dueSource.deadline : '',
      theirs ? { percent: theirs.percent / 100 } : '',
      r.kept ? doneText(language, null) : told ?? stands,
      date(r.doneOn),
      r.delivered || !theirs ? '' : says(language, lowest, theirs.overdue && lowest !== null && expected === null),
      r.delivered ? null : date(speaker?.checkedOn),
      r.delivered ? null : date(expected),
      (theirs?.waitsToStart && waitsForText(language, theirs.heldUpBy.map((h) => h.name), theirs.needs > 0)) || '',
      whoWaitsText(language, r.waiting.map((w) => w.name), theirs?.teamWaits ?? false),
    ];
  });
  return {
    name: m.transfer.commitmentsSheet,
    rows: [[c.name, c.group, c.owners, c.due, c.dueFrom, c.percent, c.state, c.doneOn, c.says, c.saidOn, c.expected, c.waitsFor, c.waiting], ...body],
    widths: [44, 26, 34, 13, 22, 10, 12, 13, 22, 13, 13, 44, 28],
    rtl: language === 'ar',
  };
}

export function commitmentsXlsx(sheet: WriteSheet, project: { code: string }, language: Locale): Uint8Array {
  return writeXlsx([sheet], { title: `${project.code} ${messages(language).transfer.commitmentsSheet}`, creator: 'Almodeer' });
}
