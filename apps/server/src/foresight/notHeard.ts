/**
 * Not heard yet as the server reads it (docs/foresight.md section 8): the facts `app.not_heard` gives
 * the managers, with each commitment's due date from the Schedule's engine and each contract duty's
 * date from the contract calendar, judged into lines by packages/domain/src/notHeard.ts. Read under
 * the caller's row-level security, as a manager. Nothing here reads sign-ins, page views, read marks,
 * Ask's questions, What Deputy did or the audit trail, and no line carries a person.
 */
import { sql, type Tx } from '@almodeer/db';
import { calendarView, expectedNext, lastWordFrom, notHeardLines, type ExpectedNext, type NotHeardInput, type NotHeardResult, type OwnerFact } from '@almodeer/domain';
import { requireManager } from '../access';
import { loadCommitments, myPerson } from '../commitments/load';
import { loadDue } from '../living/load';

type Row = { kind: string; record_id: string; party_id: string | null; facts: Record<string, unknown> };

export interface NotHeardData {
  today: string;
  result: NotHeardResult;
  /** What others owe us next, not yet due. */
  next: ExpectedNext[];
  /** The client's own party, so that a silence of theirs can be told as such. */
  clientId: string | null;
  /** For an ask on our side: each commitment's owners, kept on the server, never returned in a line. */
  owners: Map<string, readonly OwnerFact[]>;
  /** The reader's own person on the project: an ask never goes to them. */
  readerPersonId: string | null;
  /** The last day anything was recorded from each party outside our organisation. */
  lastWords: Map<string, string | null>;
}

const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);

/** The lines for the managers; anyone else is refused before anything is read. */
export async function loadNotHeard(tx: Tx, projectId: string, userId: string, pinned: string | undefined): Promise<NotHeardData> {
  await requireManager(tx, projectId);
  const data = await loadCommitments(tx, projectId, userId, pinned);
  if (!data) throw new Error('The managers read the plan.');
  const { snapshot, calendar } = data;
  const today = snapshot.today;
  const rows = (await tx.execute<Row>(sql`select kind, record_id, party_id, facts from app.not_heard(${projectId})`)).rows;
  const of = (kind: string) => rows.filter((r) => r.kind === kind);

  const tasks = new Map(snapshot.tasks.map((t) => [t.id, t]));
  const due = new Map(data.commitments.map((c) => [c.taskId, c]));
  const owners = new Map<string, readonly OwnerFact[]>();
  const commitments: NotHeardInput['commitments'][number][] = [];
  for (const r of of('commitment')) {
    const c = due.get(r.record_id);
    const t = tasks.get(r.record_id);
    if (!c || c.kept || !t) continue;
    const list = (r.facts.owners as OwnerFact[] | null) ?? [];
    owners.set(r.record_id, list);
    commitments.push({ taskId: r.record_id, name: c.name, due: c.due, start: t.start, partyId: r.party_id, owners: list, lastCheckin: str(r.facts.lastCheckin), heldUp: c.heldUp, delivered: !!c.delivered });
  }

  const parties = of('party').map((r) => ({ id: r.record_id, name: String(r.facts.name), kind: String(r.facts.partyKind), lastWord: str(r.facts.lastWord) }));
  const clientParty = parties.find((p) => p.kind === 'client')?.id ?? null;

  // Contract duties the client owes us, past their date and not marked done, as the contract calendar dates them.
  const duties: NotHeardInput['duties'][number][] = [];
  const dueData = await loadDue(tx, projectId, userId, pinned);
  const view = calendarView(dueData.rules, dueData.unplaced, dueData.ctx);
  for (const group of Object.values(view.groups)) {
    for (const row of group) {
      const o = row.occurrence;
      if (row.source !== 'rule' || !row.rule || row.rule.kind !== 'duty' || row.owedBy !== 'client' || !o?.on || o.mark || o.on >= today) continue;
      if (o.state !== 'earlier' && o.state !== 'passed') continue;
      duties.push({ ruleId: row.rule.id, label: row.label, on: o.on, clause: row.sourceLabel.kind === 'clause' ? row.sourceLabel.clause : null, partyId: clientParty });
    }
  }

  const readerPersonId = await myPerson(tx, projectId);
  const input: NotHeardInput = {
    today,
    calendar,
    readerPersonId,
    commitments,
    parties,
    reviews: of('review').map((r) => ({
      id: r.record_id,
      taskId: String(r.facts.taskId),
      taskName: String(r.facts.taskName),
      partyId: String(r.party_id),
      partyName: String(r.facts.partyName),
      reviewDue: String(r.facts.reviewDue),
      silenceAccepts: r.facts.silenceAccepts === true,
      silenceClause: str(r.facts.silenceClause),
    })),
    replies: of('reply').map((r) => ({
      id: r.record_id,
      documentKind: r.facts.documentKind as 'payment_request' | 'change_request' | 'question',
      title: String(r.facts.title),
      sequence: typeof r.facts.sequence === 'number' ? r.facts.sequence : null,
      partyId: r.party_id,
      sentOn: String(r.facts.sentOn),
      dueOn: str(r.facts.dueOn),
    })),
    dependencies: of('dependency').map((r) => {
      const owner = r.facts.owner as (OwnerFact & { partyId?: string }) | null;
      return {
        id: r.record_id,
        title: String(r.facts.title),
        neededBy: str(r.facts.neededBy),
        raisedOn: String(r.facts.raisedOn),
        lastReviewedOn: str(r.facts.lastReviewedOn),
        ownerPartyId: owner && !owner.ourSide ? (owner.partyId ?? null) : null,
      };
    }),
    duties,
    risks: of('risk').map((r) => ({ id: r.record_id, title: String(r.facts.title), reviewOn: str(r.facts.reviewOn), lastReviewedOn: str(r.facts.lastReviewedOn) })),
    answers: of('answer')
      .sort((a, b) => String(a.facts.answeredAt).localeCompare(String(b.facts.answeredAt)))
      .map((r) => ({
        lineKey: String(r.facts.lineKey),
        answer: r.facts.answer as 'asked' | 'heard' | 'not_needed',
        note: str(r.facts.note),
        how: str(r.facts.how) as NotHeardInput['answers'][number]['how'],
        heardOn: str(r.facts.heardOn),
        answeredOn: String(r.facts.answeredOn),
        quietUntil: str(r.facts.quietUntil),
        recordOn: str(r.facts.recordOn),
        outgoingId: str(r.facts.outgoingId),
        outgoingStatus: str(r.facts.outgoingStatus) as NotHeardInput['answers'][number]['outgoingStatus'],
        sentOn: str(r.facts.sentOn),
      })),
  };
  const result = notHeardLines(input);
  return { today, result, next: expectedNext(input, result.lines), clientId: clientParty, owners, readerPersonId, lastWords: new Map(parties.map((p) => [p.id, lastWordFrom(input, p.id)])) };
}
