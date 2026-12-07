/**
 * Commitments as a spreadsheet (UX-41), with exactly what the person sees on Commitments: the
 * team every commitment on the project, a client's or vendor's representative only the
 * commitments between their side and the team, grouped as their page groups them. Nothing about a
 * person is added that the page does not show: no scores and no counts of what anyone did.
 */
import { writeXlsx, type WriteSheet } from '@almodeer/documents';
import { lowerConfidence, type Commitment, type Confidence } from '@almodeer/domain';
import { interpolate, messages, pluralise, type Locale } from '@almodeer/i18n';
import type { PlanSnapshot } from '../plan/snapshot';

type State = 'kept' | 'overdue' | 'atRisk' | 'open';

const join = (language: Locale, items: string[]) => items.filter(Boolean).join(language === 'ar' ? '، ' : ', ');
const date = (iso: string | null | undefined) => (iso ? { date: iso } : null);

function says(language: Locale, confidence: Confidence | null, stale: boolean): string {
  const m = messages(language);
  if (!confidence) return m.commitments.noCheckin;
  return stale ? `${m.confidence[confidence]} · ${m.commitments.outOfDate}` : m.confidence[confidence];
}

/** Every commitment the team sees, in the order of their due dates. */
export function teamCommitmentsSheet(snapshot: PlanSnapshot, commitments: readonly Commitment[], language: Locale): WriteSheet {
  const m = messages(language);
  const c = m.transfer.commitmentColumns;
  const names = new Map(snapshot.people.map((p) => [p.id, p.name]));
  const parties = new Map(snapshot.parties.map((p) => [p.id, p.name]));
  const nameOf = (id: string) => names.get(id) ?? '';
  const state = (x: Commitment): State => (x.kept ? 'kept' : x.overdue ? 'overdue' : x.reasons.length > 0 ? 'atRisk' : 'open');
  // The reason the list shows: an earlier late commitment when one explains the delay, otherwise the most serious.
  const reason = (x: Commitment): string => {
    if (x.kept) return '';
    if (x.heldUpBy) {
      const owners = join(language, x.heldUpBy.owners.map(nameOf));
      if (x.heldUpBy.lateBy > 0) return interpolate(m.commitments.heldUpByLate, { name: x.heldUpBy.name, owners, late: pluralise(language, m.commitments.lateDays, x.heldUpBy.lateBy) });
      return owners ? interpolate(m.commitments.heldUpByWho, { name: x.heldUpBy.name, owners }) : interpolate(m.commitments.heldUpBy, { name: x.heldUpBy.name });
    }
    return x.reasons[0] ? m.riskReasons[x.reasons[0]] : '';
  };
  const rows = [...commitments]
    .sort((a, b) => a.due.localeCompare(b.due) || a.row - b.row)
    .map((x) => [
      x.row,
      x.name,
      join(language, x.owners.map((o) => nameOf(o.personId))),
      x.owedToPartyId ? (parties.get(x.owedToPartyId) ?? '') : '',
      date(x.due),
      m.commitments.dueSource[x.dueSource],
      date(x.finish),
      { percent: x.percentComplete / 100 },
      m.transfer.states[state(x)],
      says(language, x.confidence, x.stale),
      date(x.confidenceOn),
      date(x.expectedOn),
      reason(x),
      join(language, x.waiting.map(nameOf)),
    ]);
  return {
    name: m.transfer.commitmentsSheet,
    rows: [[c.row, c.name, c.owners, c.owedTo, c.due, c.dueFrom, c.planned, c.percent, c.state, c.says, c.saidOn, c.expected, c.reason, c.waiting], ...rows],
    widths: [6, 44, 28, 20, 13, 22, 13, 10, 12, 22, 13, 13, 44, 28],
    rtl: language === 'ar',
  };
}

export interface PartyCommitmentRow {
  name: string;
  due: string | null;
  percent: number;
  status: 'not_started' | 'in_progress' | 'done';
  relation: 'owes' | 'owed' | 'waits_on';
  owners: { personId: string; name: string; partyName: string; confidence: Confidence | null; checkedOn: string | null; expectedOn: string | null }[];
  waiting: { personId: string; name: string }[];
}

const RELATIONS = ['owes', 'owed', 'waits_on'] as const;

/** A representative's own side only, in the three groups of their page. */
export function partyCommitmentsSheet(rows: readonly PartyCommitmentRow[], today: string, language: Locale): WriteSheet {
  const m = messages(language);
  const c = m.transfer.commitmentColumns;
  const ordered = RELATIONS.flatMap((relation) => rows.filter((r) => r.relation === relation).sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.name.localeCompare(b.name)));
  const body = ordered.map((r) => {
    const kept = r.status === 'done';
    const overdue = !kept && r.due !== null && r.due < today;
    // The least sure owner speaks for a shared commitment, as on the page.
    const lowest = r.owners.reduce<Confidence | null>((acc, o) => lowerConfidence(acc, o.confidence), null);
    const speaker = r.owners.find((o) => o.confidence === lowest) ?? null;
    const expected = r.owners.map((o) => o.expectedOn).filter((d): d is string => d !== null).sort().pop() ?? null;
    return [
      r.name,
      m.commitments.partyGroups[r.relation],
      join(language, r.owners.map((o) => (o.partyName ? `${o.name} (${o.partyName})` : o.name))),
      date(r.due),
      { percent: r.percent / 100 },
      m.transfer.states[kept ? 'kept' : overdue ? 'overdue' : 'open'],
      says(language, lowest, overdue && lowest !== null && expected === null),
      date(speaker?.checkedOn),
      date(expected),
      join(language, r.waiting.map((w) => w.name)),
    ];
  });
  return {
    name: m.transfer.commitmentsSheet,
    rows: [[c.name, c.group, c.owners, c.due, c.percent, c.state, c.says, c.saidOn, c.expected, c.waiting], ...body],
    widths: [44, 26, 34, 13, 10, 12, 22, 13, 13, 28],
    rtl: language === 'ar',
  };
}

export function commitmentsXlsx(sheet: WriteSheet, project: { code: string }, language: Locale): Uint8Array {
  return writeXlsx([sheet], { title: `${project.code} ${messages(language).transfer.commitmentsSheet}`, creator: 'Almodeer' });
}
