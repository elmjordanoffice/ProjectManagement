/**
 * The commitments between a client's or vendor's side and ours, as their own page may show them: the rows
 * of `app.my_party_commitments` and, for each, whether it can start (`partyWaitOf` over
 * `app.my_party_links`). Their page, their spreadsheet, their search and One Today all read them here, so
 * their own work that waits for earlier work is told as waiting on every one of them, never as late.
 */
import { sql, type Tx } from '@almodeer/db';
import { deliveredOf, lowNote, partyWaitOf, type Confidence, type PartyDelivery, type PartyWait } from '@almodeer/domain';
import { myPerson } from './load';

export interface PartyRow extends PartyWait {
  taskId: string;
  name: string;
  due: string | null;
  /** The date is the one our saved baseline holds, not a deadline of the contract, so the page says "as first agreed", never "due" or "planned" (app.my_party_deadlines). */
  agreed: boolean;
  /** The contract's second date while neither is settled. */
  otherDue: string | null;
  percent: number;
  status: 'not_started' | 'in_progress' | 'done';
  relation: 'owes' | 'owed' | 'waits_on';
  owners: { personId: string; name: string; partyName: string; confidence: Confidence | null; checkedOn: string | null }[];
  /** The people of their own side who wait on it. */
  waiting: { personId: string; name: string }[];
  /** Someone outside their side waits on it: told as the project team, never who (E165). */
  teamWaits: boolean;
  version: number;
  kept: boolean;
  /** The day it was done, once it is; null while it is open and when no day is recorded. */
  doneOn: string | null;
  /** Delivered and waiting for them, once they were asked to answer it (E168); on their own side's work, before that too, with no day. Left out for anything else. */
  delivered?: PartyDelivery;
  /**
   * Past its date, not done and not delivered. Their own side's work that waits for earlier work is told as waiting, never as
   * late: that rule protects them. What our side owes them is past its date even while it waits.
   */
  overdue: boolean;
}

/** The rows, and the links between them: which row comes before which, and nothing more of the plan. */
export async function partyCommitments(tx: Tx, projectId: string, today: string): Promise<{ rows: PartyRow[]; links: { predecessorId: string; successorId: string }[] }> {
  const rows = (
    await tx.execute<{
      task_id: string;
      name: string;
      due: string | null;
      percent: number;
      status: PartyRow['status'];
      relation: PartyRow['relation'];
      owners: PartyRow['owners'];
      waiting: PartyRow['waiting'];
      team_waits: boolean;
      version: number;
    }>(sql`select task_id, name, due::text, percent, status, relation, owners, waiting, team_waits, version from app.my_party_commitments(${projectId})`)
  ).rows;
  const links = (
    await tx.execute<{ predecessor_id: string; successor_id: string; holds: boolean; late_behind: boolean }>(
      sql`select predecessor_id, successor_id, holds, late_behind from app.my_party_links(${projectId})`,
    )
  ).rows.map((l) => ({ predecessorId: l.predecessor_id, successorId: l.successor_id, holds: l.holds, lateBehind: l.late_behind }));
  const contract = new Map(
    (await tx.execute<{ task_id: string; other: string | null }>(sql`select task_id, other::text from app.my_party_deadlines(${projectId})`)).rows.map((r) => [r.task_id, r.other]),
  );
  const doneOn = new Map(
    (await tx.execute<{ task_id: string; done_on: string | null }>(sql`select task_id, done_on::text from app.my_party_done_days(${projectId})`)).rows.map((r) => [r.task_id, r.done_on]),
  );
  const delivered = new Map(
    (await tx.execute<{ task_id: string; on: string | null; answer_by: string | null }>(sql`select task_id, delivered_on::text as on, review_due::text as answer_by from app.my_party_delivered(${projectId})`)).rows.map((r) => [r.task_id, r]),
  );
  /**
   * What they may read of a row's delivery, how late it was counted against the date their page gives it. Of work
   * owed to them, nothing at all until they were asked to answer it: not even that there is a delivery with no day.
   * Their own side's work says that it asks nothing more of them.
   */
  const deliveryOf = (taskId: string, r: Pick<(typeof rows)[number], 'due' | 'status' | 'relation'>): PartyDelivery | undefined => {
    const d = delivered.get(taskId);
    if (!d || (d.on === null && r.relation !== 'owes')) return undefined;
    const dates = [r.due, contract.get(taskId) ?? null].filter((on): on is string => on !== null).sort();
    return { on: d.on, daysAfter: deliveredOf({ status: r.status, deliveredOn: d.on, dates })?.daysAfter ?? null, answerBy: d.answer_by };
  };
  const byId = new Map(rows.map((r) => [r.task_id, { name: r.name, due: r.due, kept: r.status === 'done', delivered: delivered.has(r.task_id) }]));
  return {
    rows: rows.map(({ task_id, team_waits, ...r }) => {
      const wait = partyWaitOf(task_id, byId, links, today);
      const kept = r.status === 'done';
      const delivery = deliveryOf(task_id, r);
      const overdue = !kept && !delivered.has(task_id) && r.due !== null && r.due < today && !(r.relation === 'owes' && wait.waitsToStart);
      return { ...r, taskId: task_id, teamWaits: team_waits, agreed: r.due !== null && !contract.has(task_id), otherDue: contract.get(task_id) ?? null, ...wait, kept, doneOn: doneOn.get(task_id) ?? null, ...(delivery ? { delivered: delivery } : {}), overdue };
    }),
    links: links.map((l) => ({ predecessorId: l.predecessorId, successorId: l.successorId })),
  };
}

/** Who a representative is, their party, the project manager, whom their check-in reaches (the thank-you names them), and the days the project works, among which a landing day is given. */
export async function partyHead(tx: Tx, projectId: string): Promise<{ myPersonId: string | null; partyName: string | null; managerName: string | null; calendar: { workingWeekdays: number[]; holidays: string[] } }> {
  const party = (await tx.execute<{ name: string }>(sql`select pa.name from party pa where pa.id = app.guest_party(${projectId})`)).rows[0];
  // Our own side is visible to a representative, so this reads under their row-level security.
  const manager = (
    await tx.execute<{ name: string }>(
      sql`select pe.name from project_member m join person pe on pe.project_id = m.project_id and pe.user_id = m.user_id
          where m.project_id = ${projectId} and m.role = 'manager' limit 1`,
    )
  ).rows[0];
  const days = (await tx.execute<{ working: number[]; holidays: string[] }>(sql`select working_weekdays as working, holidays::text[] as holidays from project where id = ${projectId}`)).rows[0]!;
  return {
    myPersonId: await myPerson(tx, projectId),
    partyName: party?.name ?? null,
    managerName: manager?.name ?? null,
    calendar: { workingWeekdays: days.working, holidays: days.holidays },
  };
}

/** An owner of a row, with what they last said of it: when overdue work will land, and what would help while their confidence is low. */
export interface PartyOwner {
  personId: string;
  name: string;
  partyName: string;
  confidence: Confidence | null;
  checkedOn: string | null;
  expectedOn: string | null;
  /** They said how sure they are, the date has passed since, and they have given no new one. */
  stale: boolean;
  note: string | null;
}

/**
 * What a row's owners said, from each of their own people's check-ins, oldest first. Row-level security
 * shows a representative only their own party's check-ins, the same owners whose confidence they see.
 */
export async function saidBy(tx: Tx, projectId: string, rows: readonly PartyRow[]): Promise<(r: PartyRow) => PartyOwner[]> {
  const history = new Map<string, { confidence: Confidence; note: string | null; expectedOn: string | null }[]>();
  if (rows.length > 0) {
    for (const r of (
      await tx.execute<{ task_id: string; person_id: string; confidence: Confidence; note: string | null; expected_on: string | null }>(
        sql`select task_id, person_id, confidence, note, expected_on::text from commitment_checkin
            where project_id = ${projectId} order by checked_on, created_at, id`,
      )
    ).rows) {
      const key = `${r.task_id}:${r.person_id}`;
      history.set(key, [...(history.get(key) ?? []), { confidence: r.confidence, note: r.note, expectedOn: r.expected_on }]);
    }
  }
  return (r) =>
    r.owners.map((o) => {
      const theirs = history.get(`${r.taskId}:${o.personId}`) ?? [];
      const expectedOn = theirs.at(-1)?.expectedOn ?? null;
      return { ...o, expectedOn, stale: r.overdue && o.confidence !== null && expectedOn === null, note: lowNote(theirs) };
    });
}

/** What the contract gives the client: the working days they have to answer a delivery, or what counts as accepting any of them. */
export interface PartyTerm {
  term: 'answer' | 'accepted_when';
  /** For an answer, how many days, as the contract counts them; null for the rest. */
  days: number | null;
  /** The contract's own words, in a document shared with their side. */
  passageId: string;
  clause: string | null;
  text: string;
  documentId: string;
  documentTitle: string;
}

/**
 * The terms whose clauses the reader may read. `app.my_party_terms` names the passages, and only to a
 * representative of the client; the passages are read here under the reader's own row-level security, so
 * a contract that is not shared with their side gives no term at all.
 */
export async function partyTerms(tx: Tx, projectId: string): Promise<PartyTerm[]> {
  const rows = (
    await tx.execute<{ term: PartyTerm['term']; days: number | null; passage_id: string; clause_ref: string | null; text: string; document_id: string; title: string }>(
      sql`select t.term, t.days, t.passage_id, p.clause_ref, p.text, d.id as document_id, d.title
          from app.my_party_terms(${projectId}) with ordinality t(term, days, passage_id, n)
          join passage p on p.id = t.passage_id join source_document d on d.id = p.document_id order by t.n`,
    )
  ).rows;
  return rows.map((r) => ({ term: r.term, days: r.days, passageId: r.passage_id, clause: r.clause_ref, text: r.text, documentId: r.document_id, documentTitle: r.title }));
}
