/**
 * The commitments between a client's or vendor's side and ours, as they may read them: the rows of
 * `app.my_party_commitments` once `betweenSides` (packages/domain) has left out what is ours to know. Their page,
 * their Today, their spreadsheet, their search and One Today all read them here, so none of them can say which of our
 * work stands before theirs, whose it is, or that something of ours is late.
 */
import { sql, withContext, type Db, type SQL, type Tx } from '@almodeer/db';
import { betweenSides, dayOffOf, deliveredOf, lowNote, withOff, type Confidence, type DayOff, type PartyDelivery, type SidesRow, type YouAreOwed, type YouOwe } from '@almodeer/domain';
import { createCalendar } from '@almodeer/schedule';
import { clausesRead, daysOff, nearDayOff } from '../living/daysOff';
import { fault, log } from '../logger';
import { actingManager } from '../status/pipeline';
import { myPerson } from './load';

/** What their side owes: theirs to read in full, with who has it, how far it is and what they said of it. */
export interface OwedByThem extends YouOwe {
  relation: 'owes';
  percent: number;
  version: number;
  owners: { personId: string; name: string; partyName: string; confidence: Confidence | null; checkedOn: string | null }[];
  /** The people of their own side who wait on it. */
  waiting: { personId: string; name: string }[];
  /** Someone outside their side waits on it: told as the project team, never who (E165). */
  teamWaits: boolean;
}
/** What is owed to them, as it was promised. */
export interface OwedToThem extends YouAreOwed {
  relation: 'owed';
  /** The people of their own side who wait on it. */
  waiting: { personId: string; name: string }[];
}
export type PartyRow = OwedByThem | OwedToThem;

/** Whether the person stands for a client or a vendor on the project. Nobody else has a side whose commitments are theirs to read: an observer reads none, whichever party they come from (docs/prd.md section 3.2). */
async function standsForAParty(tx: Tx, projectId: string): Promise<boolean> {
  return (await tx.execute<{ stands: boolean }>(sql`select coalesce(app.project_role(${projectId}) in ('client_rep', 'vendor_rep'), false) as stands`)).rows[0]!.stands;
}

/** What their side owes, in the order it needs them, and then what is owed to them, in the order of its dates; and the links between those rows alone. */
export async function partyCommitments(tx: Tx, projectId: string, today: string): Promise<{ rows: PartyRow[]; links: { predecessorId: string; successorId: string }[] }> {
  if (!(await standsForAParty(tx, projectId))) return { rows: [], links: [] };
  const all = (
    await tx.execute<{
      task_id: string;
      name: string;
      due: string | null;
      percent: number;
      status: 'not_started' | 'in_progress' | 'done';
      relation: SidesRow['relation'];
      owners: OwedByThem['owners'];
      waiting: OwedByThem['waiting'];
      team_waits: boolean;
      version: number;
    }>(sql`select task_id, name, due::text, percent, status, relation, owners, waiting, team_waits, version from app.my_party_commitments(${projectId})`)
  ).rows;
  const links = (
    await tx.execute<{ predecessor_id: string; successor_id: string; holds: boolean }>(sql`select predecessor_id, successor_id, holds from app.my_party_links(${projectId})`)
  ).rows.map((l) => ({ predecessorId: l.predecessor_id, successorId: l.successor_id, holds: l.holds }));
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
   * What they may read of a row's delivery. Of work owed to them, nothing at all until they were asked to answer it: not
   * even that there is a delivery with no day. Their own side's work says that it asks nothing more of them.
   */
  const deliveryOf = (r: (typeof all)[number]): PartyDelivery | undefined => {
    const d = delivered.get(r.task_id);
    if (!d || (d.on === null && r.relation !== 'owes')) return undefined;
    const dates = [r.due, contract.get(r.task_id) ?? null].filter((on): on is string => on !== null).sort();
    return { on: d.on, daysAfter: deliveredOf({ status: r.status, deliveredOn: d.on, dates })?.daysAfter ?? null, answerBy: d.answer_by };
  };
  const { youOwe, youAreOwed } = betweenSides(
    all.map((r): SidesRow => {
      const delivery = deliveryOf(r);
      return {
        taskId: r.task_id,
        name: r.name,
        due: r.due,
        agreed: r.due !== null && !contract.has(r.task_id),
        otherDue: contract.get(r.task_id) ?? null,
        relation: r.relation,
        kept: r.status === 'done',
        doneOn: doneOn.get(r.task_id) ?? null,
        ...(delivery ? { delivered: delivery } : {}),
      };
    }),
    links,
    today,
  );
  const of = new Map(all.map((r) => [r.task_id, r]));
  const rows: PartyRow[] = [
    ...youOwe.map((p): OwedByThem => {
      const { percent, version, owners, waiting, team_waits } = of.get(p.taskId)!;
      return { relation: 'owes', ...p, percent, version, owners, waiting, teamWaits: team_waits };
    }),
    ...youAreOwed.map((p): OwedToThem => ({ relation: 'owed', ...p, waiting: of.get(p.taskId)!.waiting })),
  ];
  const told = new Set(rows.map((r) => r.taskId));
  return { rows, links: links.filter((l) => told.has(l.predecessorId) && told.has(l.successorId)).map(({ predecessorId, successorId }) => ({ predecessorId, successorId })) };
}

/** Whoever asks, and how they read. */
interface Reader {
  db: Db;
  orgId: string;
  run: <T>(fn: (tx: Tx) => Promise<T>) => Promise<T>;
}

/**
 * The clause that each of these dates of the Schedule was entered with, by its task. A representative doesn't read the Schedule:
 * it is asked for as whoever manages the project, for the dates that are told on their own pages alone, and goes no further than
 * this file. The clause itself is always read with their own rights.
 */
async function clausesOf({ db, orgId, run }: Reader, projectId: string, dates: SQL): Promise<Map<string, string>> {
  const manager = await run((tx) => actingManager(tx, projectId));
  if (!manager) return new Map();
  const { rows } = await withContext(db, { userId: manager, orgId }, (tx) =>
    tx.execute<{ id: string; clause: string }>(sql`select t.id, t.deadline_source as clause from plan_task t where t.project_id = ${projectId} and t.deadline_source is not null and ${dates}`),
  );
  return new Map(rows.map((r) => [r.id, r.clause]));
}

const theseTasks = (rows: readonly { taskId: string }[]) => sql`t.id = any(${sql.param(rows.map((r) => r.taskId))}::uuid[])`;

/** Those of these dates that the reader can read in the contract or an annex; none where that can't be known. */
async function readInContract(reader: Reader, projectId: string, dates: SQL): Promise<Set<string>> {
  try {
    const clauseOf = await clausesOf(reader, projectId, dates);
    if (!clauseOf.size) return new Set();
    const read = await reader.run((tx) => clausesRead(tx, projectId, [...clauseOf.values()]));
    return new Set([...clauseOf].flatMap(([id, source]) => (read.has(source) ? [id] : [])));
  } catch (error) {
    log('error', 'commitments.clause_not_read', { project: projectId, ...fault(error) });
    return new Set();
  }
}

/** The rows whose date is said to be the contract's: those whose clause the reader can read. */
export const inContract = (reader: Reader, projectId: string, rows: readonly PartyRow[]): Promise<Set<string>> => readInContract(reader, projectId, theseTasks(rows));

/** The project's go-live milestone, as `app.benefit_key_milestone` picks it. */
const goLiveOf = (projectId: string) => sql`t.id = (select k.id from plan_task k join project p on p.id = k.project_id
  where p.id = ${projectId} and k.kind = 'task' and k.duration = 0 and (k.id = p.go_live_task_id or k.deadline = p.finishes_on)
  order by (k.id is not distinct from p.go_live_task_id) desc, k.position desc, k.id desc limit 1)`;

/**
 * The project's own date as somebody who reads no forecast is told it: whether it may be said to be the contract's, because they can
 * read its clause there, and the contract's own day where that is a day off ("28 August, a Saturday, so by 26 August"). Whoever can't
 * read the clause is told the date the project holds, and that alone.
 */
export async function goLiveSaid(reader: Reader, projectId: string, due: string): Promise<{ inContract: boolean; off?: DayOff }> {
  const [taskId] = await readInContract(reader, projectId, goLiveOf(projectId));
  if (!taskId) return { inContract: false };
  const [read] = await withDaysOff(reader, projectId, { rows: [{ taskId, due, agreed: false, otherDue: null }], calendar: await reader.run((tx) => workingDays(tx, projectId)) });
  return { inContract: true, ...withOff(read!) };
}

/**
 * That day off alone. The organisation's leaders (`leads`) are told the date as the contract's and read no clause of it, so where a
 * clause gives the very day the project holds, and that is a day off, the calendar says its working day. Nothing is asked of a date
 * with no day off beside it.
 */
export async function goLiveDayOff(reader: Reader, projectId: string, due: string, leads: boolean): Promise<DayOff | null> {
  const cal = createCalendar(await reader.run((tx) => workingDays(tx, projectId)));
  if (!nearDayOff(due, cal)) return null;
  if (!leads) return (await goLiveSaid(reader, projectId, due)).off ?? null;
  return (await clausesOf(reader, projectId, goLiveOf(projectId))).size ? dayOffOf(due, cal) : null;
}

/**
 * The rows with the contract's own day where that is a day off, for whoever can read the clause that gives it: "15 May (a
 * Saturday, so by 13 May)" (docs/living-plans.md 4.4). One that isn't shared with their side, isn't found or can't be read gives
 * nothing, and the row is then like any other: the day it holds is told alone.
 */
export async function withDaysOff<R extends Pick<PartyRow, 'taskId' | 'due' | 'agreed' | 'otherDue'>>(reader: Reader, projectId: string, { rows, calendar }: { rows: readonly R[]; calendar: { workingWeekdays: number[]; holidays: string[] } }): Promise<(R & { off?: DayOff })[]> {
  const cal = createCalendar(calendar);
  const asked = rows.filter((r) => r.due !== null && !r.agreed && r.otherDue === null && nearDayOff(r.due, cal));
  if (!asked.length) return [...rows];
  try {
    const clauseOf = await clausesOf(reader, projectId, theseTasks(asked));
    if (!clauseOf.size) return [...rows];
    const off = await reader.run((tx) => daysOff(tx, projectId, asked.map((r) => ({ id: r.taskId, deadline: r.due, deadlineSource: clauseOf.get(r.taskId) ?? null })), cal));
    return rows.map((r) => (off.has(r.taskId) ? { ...r, off: off.get(r.taskId)! } : r));
  } catch (error) {
    log('error', 'commitments.day_off_not_read', { project: projectId, ...fault(error) });
    return [...rows];
  }
}

/** The days the project works. */
export async function workingDays(tx: Tx, projectId: string): Promise<{ workingWeekdays: number[]; holidays: string[] }> {
  const days = (await tx.execute<{ working: number[]; holidays: string[] }>(sql`select working_weekdays as working, holidays::text[] as holidays from project where id = ${projectId}`)).rows[0]!;
  return { workingWeekdays: days.working, holidays: days.holidays };
}

/** Who a representative is, their party and ours by name, the project manager, whom their check-in reaches (the thank-you names them), and the days the project works, among which a landing day is given. */
export async function partyHead(tx: Tx, projectId: string): Promise<{ myPersonId: string | null; partyName: string | null; teamName: string | null; managerName: string | null; calendar: { workingWeekdays: number[]; holidays: string[] } }> {
  const party = (await tx.execute<{ name: string }>(sql`select pa.name from party pa where pa.id = app.guest_party(${projectId})`)).rows[0];
  // Our own side is visible to a representative, so these read under their row-level security.
  const team = (await tx.execute<{ name: string }>(sql`select name from party where project_id = ${projectId} and kind = 'internal' order by created_at, id limit 1`)).rows[0];
  const manager = (
    await tx.execute<{ name: string }>(
      sql`select pe.name from project_member m join person pe on pe.project_id = m.project_id and pe.user_id = m.user_id
          where m.project_id = ${projectId} and m.role = 'manager' limit 1`,
    )
  ).rows[0];
  return {
    myPersonId: await myPerson(tx, projectId),
    partyName: party?.name ?? null,
    teamName: team?.name ?? null,
    managerName: manager?.name ?? null,
    calendar: await workingDays(tx, projectId),
  };
}

/** An owner of a row of their own, with what they last said of it: when overdue work will land, and what would help while their confidence is low. */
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
export async function saidBy(tx: Tx, projectId: string, rows: readonly PartyRow[]): Promise<(r: OwedByThem) => PartyOwner[]> {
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
