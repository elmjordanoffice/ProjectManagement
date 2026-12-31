/**
 * What the rehearsal room's signs read (docs/foresight.md section 7.2), gathered as the manager who
 * rehearses, under row-level security: the Schedule and step 3c's forecast as the status rule reads
 * them, who each task is assigned to and their side, the confirmed penalties, review periods and the
 * rule for silence, the open assumptions and dependencies with the tasks they rest on, a contract
 * passage that leaves public holidays out of working days, the lessons offered here of what went wrong, and the outside
 * view of the organisation's finished projects. Never a check-in's level, a people prompt or a
 * stakeholder's assessment.
 */
import { sql, type Tx } from '@almodeer/db';
import { entryLabel, findSigns, type RehearsalInput, type RehearsalSign } from '@almodeer/domain';
import { runStatus } from '../status/pipeline';
import { clauseOf, currentFacts } from '../living/load';
import { latestRun } from '../reading/shared';
import { lessonsThat, offersOf } from '../routers/lessons';

const OUR_SIDE = new Set(['internal', 'sponsor']);

/** Words that leave public holidays out of working days, in English and Arabic, beside a working day. */
const HOLIDAYS = /public holidays|official holidays|العطل الرسمية|العطلات الرسمية|الإجازات الرسمية/iu;
const WORKING_DAY = /working days?|business days?|أيام العمل|يوم العمل|أيام عمل/iu;
/** A confirmed rule that says what the client's silence means: deemed accepted. */
const SILENCE = /deemed (?:to (?:be|have been) )?accepted|silence|يُعدّ مقبول|يعد مقبول|يُعتبر مقبول|يعتبر مقبول|سكوت/iu;

const clauseLabel = (clause: string | null, fallback: string) => (clause ? `Clause ${clause}` : fallback);

/**
 * The outside view of section 5.6, as `app.outside_view` gives it to the managers: how many of the
 * organisation's finished projects of the same approach there are (`n`) and how many finished after
 * their first baseline (`late`), which it gives only from three. Below three there is no outside view.
 */
async function outsideView(tx: Tx, projectId: string): Promise<RehearsalInput['outsideView']> {
  const view = (await tx.execute<{ v: { n?: number; late?: number } | null }>(sql`select app.outside_view(${projectId}) as v`)).rows[0]?.v;
  return view && typeof view.n === 'number' && typeof view.late === 'number' ? { finished: view.n, after: view.late } : null;
}

/**
 * How far a rehearsal can rest on the contract. Its penalties, review periods and rules count once they are confirmed, so it is
 * `ready` from the first confirmed fact; `unconfirmed` where it was read and nothing of it is confirmed; `unread` where it is
 * only here.
 */
export async function contractFor(tx: Tx, projectId: string): Promise<'none' | 'unread' | 'unconfirmed' | 'ready'> {
  if ((await currentFacts(tx, projectId)).length > 0) return 'ready';
  const { rows } = await tx.execute(
    sql`select 1 from source_document where project_id = ${projectId} and purpose = 'source' and kind = 'contract' and status not in ('refused', 'failed') limit 1`,
  );
  if (!rows.length) return 'none';
  return (await latestRun(tx, projectId)) ? 'unconfirmed' : 'unread';
}

/** The records the signs rest on, for the project's today, as the manager reads them; null when the project has no status to read. */
export async function rehearsalInput(tx: Tx, projectId: string, userId: string, pinned: string | undefined): Promise<RehearsalInput | null> {
  const run = await runStatus(tx, projectId, userId, pinned, { record: false });
  if (!run) return null;
  const schedule = run.read.evidence.schedule;
  const today = run.day;

  const assignees = (
    await tx.execute<{ task_id: string; person_id: string; name: string; party: string; kind: string }>(
      sql`select a.task_id, p.id as person_id, p.name, pa.name as party, pa.kind::text as kind
          from task_assignment a join person p on p.id = a.person_id join party pa on pa.id = p.party_id
          where a.project_id = ${projectId} order by a.task_id, p.name`,
    )
  ).rows.map((r) => ({ taskId: r.task_id, personId: r.person_id, name: r.name, partyName: r.party, ourSide: OUR_SIDE.has(r.kind) }));

  const facts = await currentFacts(tx, projectId);
  const penalties = facts
    .filter((f) => f.item.kind === 'penalty' && (f.item.fields as { kind?: string }).kind === 'delay')
    .map((f) => ({ id: f.id, label: clauseLabel(clauseOf(f), f.link.label) }));
  const reviewPeriods = facts
    .filter((f) => f.item.kind === 'obligation' && (f.item.fields as { kind?: string; owedBy?: string }).kind === 'approval' && (f.item.fields as { owedBy?: string }).owedBy !== 'supplier')
    .map((f) => ({ id: f.id, label: clauseLabel(clauseOf(f), f.link.label), days: (f.item.fields as { noticeDays?: number | null }).noticeDays ?? null }));
  const silenceRule = facts.some((f) => f.item.kind === 'acceptance_criterion' && SILENCE.test(JSON.stringify(f.item.fields)));

  // A confirmed fact, else a passage of the contract or an annex, that leaves public holidays out of working days.
  const fact = facts.find((f) => HOLIDAYS.test(JSON.stringify(f.item.fields)) && WORKING_DAY.test(JSON.stringify(f.item.fields)));
  let holidaysRule: RehearsalInput['holidaysRule'] = fact ? { kind: 'fact', id: fact.id, label: clauseLabel(clauseOf(fact), fact.link.label) } : null;
  if (!holidaysRule) {
    const passages = (
      await tx.execute<{ id: string; clause_ref: string | null; text: string; title: string }>(
        sql`select p.id, p.clause_ref, p.text, d.title from passage p join source_document d on d.id = p.document_id
            where d.project_id = ${projectId} and d.kind in ('contract', 'annex') order by d.created_at, p.ordinal`,
      )
    ).rows;
    const passage = passages.find((p) => HOLIDAYS.test(p.text) && WORKING_DAY.test(p.text));
    if (passage) holidaysRule = { kind: 'passage', id: passage.id, label: clauseLabel(passage.clause_ref, passage.title) };
  }

  const entries = (
    await tx.execute<{ id: string; kind: 'assumption' | 'dependency'; number: number | null; title: string; fields: Record<string, unknown>; updated: boolean; tasks: string[] | null }>(
      sql`select e.id, e.kind::text as kind, e.number, e.title, e.fields, (e.last_reviewed_on is not null or e.note is not null) as updated,
                 (select array_agg(distinct x.t) from (
                    select l.to_id as t from record_link l where l.from_type = 'register_entry' and l.from_id = e.id and l.to_type = 'plan_task'
                    union select l.from_id from record_link l where l.to_type = 'register_entry' and l.to_id = e.id and l.from_type = 'plan_task') x) as tasks
          from register_entry e
          where e.project_id = ${projectId} and e.state = 'confirmed' and e.status = 'open' and e.kind in ('assumption', 'dependency')
          order by e.kind, e.number`,
    )
  ).rows;
  const date = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
  const assumptions = entries
    .filter((e) => e.kind === 'assumption')
    .map((e) => ({ id: e.id, label: entryLabel('assumption', e.number) ?? '', title: e.title, confirmBy: date(e.fields.confirmBy), taskIds: e.tasks ?? [] }));
  const dependencies = entries
    .filter((e) => e.kind === 'dependency')
    .map((e) => ({ id: e.id, label: entryLabel('dependency', e.number) ?? '', title: e.title, neededBy: date(e.fields.neededBy), updated: e.updated, taskIds: e.tasks ?? [] }));

  // A way to fail rests on what went wrong elsewhere. A lesson that saved something went well, and one that says neither isn't guessed at.
  const wentWrong = await lessonsThat(tx, 'cost');
  const lessons = (await offersOf(tx, projectId)).filter((o) => o.answer !== 'not_relevant' && wentWrong.has(o.lessonId)).map((o) => ({ id: o.lessonId, title: o.title, project: o.projectName }));

  return {
    today,
    schedule,
    agile: run.read.evidence.agile,
    forecast: run.result.forecast,
    assignees,
    penalties,
    assumptions,
    dependencies,
    holidaysRule,
    reviewPeriods,
    silenceRule,
    lessons,
    outsideView: await outsideView(tx, projectId),
  };
}

/** The signs that hold now, the closest first, with the project's today and stage; null when the project has no status to read. */
export async function currentSigns(tx: Tx, projectId: string, userId: string, pinned: string | undefined): Promise<{ today: string; signs: RehearsalSign[] } | null> {
  const input = await rehearsalInput(tx, projectId, userId, pinned);
  return input ? { today: input.today, signs: findSigns(input) } : null;
}
