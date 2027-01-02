/**
 * Drafting the registers for the project manager (docs/spaces-and-registers.md sections 8 and 15):
 * starting them, where code composes at once what comes straight from a source and Deputy, when it
 * is set up, drafts the judgement in the background; keeping them current when a manager opens
 * Today, Plan or Run, where code drafts what needs no judgement and Deputy is asked once for each set
 * of evidence that arrived since its last run; and saving what Deputy drafted, every row a draft and
 * every change to a confirmed row a proposal, after the checks of packages/ai/src/registers.ts.
 *
 * Everything here runs as the manager who asked, under row-level security. Logs hold counts and
 * ids, never the words sent or received.
 */
import { createHash } from 'node:crypto';
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import {
  AiError,
  canonicalJson,
  draftRegisters,
  NO_USAGE,
  REGISTERS_PROMPT_VERSIONS,
  updateRegisters,
  type AiSetup,
  type CheckedRegisters,
  type DraftCounts,
  type RegistersBrief,
  type RegistersEvidence,
} from '@almodeer/ai';
import {
  changeLabel,
  emptyFields,
  obligationMessages,
  parseFields,
  qualityDrafts,
  stakeholderDrafts,
  type ItemFields,
  type PartyKind,
  type RegisterKind,
} from '@almodeer/domain';
import type { Locale } from '@almodeer/i18n';
import { recordAction, type Sent } from '../living/actions';
import { currentFacts, namedNow, type LiveFact } from '../living/load';
import { backoff, MAX_ATTEMPTS, type ClaimedJob, type JobOutcome } from '../pipeline';
import { loadBrief } from '../plans/brief';
import { loadSnapshot } from '../routers/plan';
import { draftMomentLessons } from '../knowledge/moments';
import { todayIn } from '../plan/snapshot';

const asJob = (job: ClaimedJob) => ({ userId: job.requested_by, orgId: job.org_id });
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/** The payload a drafting run keeps: ids, times and the evidence fingerprint only (docs/architecture.md section 3.8). */
export interface DraftPayload {
  mode: 'first' | 'update';
  /** The fingerprint of what the run is given: the evidence, or for a first draft the start. */
  key: string;
  language: Locale;
  /** The newest evidence this run includes. */
  newest: string | null;
  /** Evidence newer than this was given; null for everything there is. */
  since: string | null;
}

/** Whether any register of the project holds a row, whatever its state: the registers have started. */
export async function registersStarted(tx: Tx, projectId: string): Promise<boolean> {
  const row = (
    await tx.execute<{ started: boolean }>(
      sql`select exists (select 1 from register_entry where project_id = ${projectId})
            or exists (select 1 from stakeholder where project_id = ${projectId})
            or exists (select 1 from raci_assignment where project_id = ${projectId})
            or exists (select 1 from communication_item where project_id = ${projectId})
            or exists (select 1 from quality_check where project_id = ${projectId})
            or exists (select 1 from app.register_draft_runs(${projectId}) r where r.payload->>'mode' = 'first') as started`,
    )
  ).rows[0];
  return row?.started ?? false;
}

/**
 * Whether Deputy's first drafts are still on offer in registers that already hold something, which a person may have written by
 * hand: until Deputy has been given the first draft, or a manager has turned it down. A first draft that failed is offered again,
 * and a project that is closing has no use for one.
 */
export async function draftsOffered(tx: Tx, projectId: string, runs: readonly DraftRun[]): Promise<boolean> {
  if (runs.some((r) => r.payload.mode === 'first' && r.status !== 'failed')) return false;
  const { rows } = await tx.execute<{ offered: boolean }>(
    sql`select p.phase <> 'closing' and not exists (select 1 from register_draft_refusal r where r.project_id = p.id) as offered from project p where p.id = ${projectId}`,
  );
  return rows[0]?.offered ?? false;
}

export interface DraftRun {
  id: string;
  status: 'queued' | 'running' | 'done' | 'failed';
  payload: DraftPayload;
  createdAt: Date;
}

/** The project's drafting runs, the latest first, whoever asked for them. */
export async function draftRuns(tx: Tx, projectId: string): Promise<DraftRun[]> {
  return (
    await tx.execute<{ id: string; status: DraftRun['status']; payload: DraftPayload; created_at: Date }>(
      sql`select id, status, payload, created_at from app.register_draft_runs(${projectId})`,
    )
  ).rows.map((r) => ({ id: r.id, status: r.status, payload: r.payload, createdAt: new Date(r.created_at) }));
}

async function people(tx: Tx, projectId: string) {
  return (
    await tx.execute<{
      id: string; name: string; party_id: string; party_kind: PartyKind; organisation: string; role_title: string | null; project_role: string | null; on_project: boolean;
    }>(
      sql`select pe.id, pe.name, pe.party_id, pa.kind as party_kind, pa.name as organisation, pe.role_title, pm.role as project_role,
                 pe.user_id is null or app.has_account(pe.id) as on_project
          from person pe join party pa on pa.id = pe.party_id
          left join project_member pm on pm.project_id = pe.project_id and pm.user_id = pe.user_id
          where pe.project_id = ${projectId} order by pe.created_at, pe.id`,
    )
  ).rows;
}

/**
 * Starts the registers: code composes at once the stakeholder rows, the communication items for our
 * reporting and notice obligations, and the quality checks of the criteria tied to a deliverable;
 * Deputy, when it is set up, is asked for the first draft. Safe to repeat: nothing is composed twice.
 */
export async function startRegisters(
  tx: Tx,
  ctx: { orgId: string; userId: string; ai: () => AiSetup },
  projectId: string,
  language: Locale,
): Promise<{ stakeholders: number; messages: number; checks: number; deputy: boolean }> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${projectId} || ':registers', 0))`);
  const composed = await composeByCode(tx, ctx.orgId, projectId);
  const ai = ctx.ai();
  let deputy = false;
  if (ai.available) {
    const payload: DraftPayload = { mode: 'first', key: sha256(`first:${projectId}`), language, newest: null, since: null };
    const queued = (
      await tx.execute<{ id: string }>(
        sql`insert into job (id, org_id, kind, subject_id, requested_by, payload)
            values (app.uuidv7(), ${ctx.orgId}, 'draft_registers', ${projectId}, app.user_id(), ${JSON.stringify(payload)}::jsonb)
            on conflict (subject_id, (payload->>'key')) where kind = 'draft_registers' and status <> 'failed' do nothing
            returning id`,
      )
    ).rows[0];
    deputy = !!queued;
  }
  return { ...composed, deputy };
}

/** The communication plan's rows that answer a duty of the contract, each with its link to it. */
const messagesOfDuties = async (tx: Tx, projectId: string) =>
  (
    await tx.execute<{ id: string }>(
      sql`select id, obligation_fact_id, obligation_fact_key, obligation_fact_hash, obligation_fact_label from communication_item
          where project_id = ${projectId} and obligation_fact_id is not null and state <> 'set_aside' order by created_at, id`,
    )
  ).rows;

/** What code composes straight from sources (docs/spaces-and-registers.md section 8, step 1). */
async function composeByCode(tx: Tx, orgId: string, projectId: string) {
  const everyone = await people(tx, projectId);
  const withRow = new Set(
    (await tx.execute<{ person_id: string }>(sql`select person_id from stakeholder where project_id = ${projectId} and person_id is not null and state <> 'set_aside'`)).rows.map((r) => r.person_id),
  );
  const rows = stakeholderDrafts(
    everyone.map((p) => ({ id: p.id, partyId: p.party_id, roleTitle: p.role_title, projectRole: p.project_role, onProject: p.on_project })),
    withRow,
  );
  for (const r of rows) {
    await tx.execute(sql`insert into stakeholder (id, org_id, project_id, person_id, party_id, role, state, origin, created_by)
                         values (app.uuidv7(), ${orgId}, ${projectId}, ${r.personId}, ${r.partyId}, ${r.role}, 'draft', 'team', app.user_id())`);
  }

  const facts = await currentFacts(tx, projectId);
  const answered = new Set(namedNow(await messagesOfDuties(tx, projectId), 'obligation', facts).values());
  const obligations = facts.filter((f) => f.kind === 'obligation');
  const messages = obligationMessages(
    obligations.map((f) => ({ id: f.id, fields: f.item.fields as ItemFields<'obligation'> })),
    answered,
  );
  for (const m of messages) {
    const link = obligations.find((f) => f.id === m.factId)!.link;
    await tx.execute(sql`insert into communication_item (id, org_id, project_id, what, frequency, kind, obligation_fact_id, obligation_fact_key, obligation_fact_hash,
                           obligation_fact_label, state, origin, created_by)
                         values (app.uuidv7(), ${orgId}, ${projectId}, ${m.what}, ${m.frequency}, ${m.kind}, ${link.id}, ${link.key}, ${link.hash}, ${link.label},
                           'draft', 'contract', app.user_id())`);
  }

  const { rows: checkRows } = await tx.execute<{ id: string }>(
    sql`select id, criterion_fact_id, criterion_fact_key, criterion_fact_hash, criterion_fact_label from quality_check
        where project_id = ${projectId} and criterion_fact_id is not null and state <> 'set_aside'`,
  );
  const checked = new Set(namedNow(checkRows, 'criterion', facts).values());
  const deliverables = facts.filter((f) => f.kind === 'deliverable');
  const checks = qualityDrafts(
    deliverables.map((f) => ({ id: f.id, fields: f.item.fields as ItemFields<'deliverable'> })),
    facts.filter((f) => f.kind === 'acceptance_criterion').map((f) => ({ id: f.id, fields: f.item.fields as ItemFields<'acceptance_criterion'> })),
    checked,
  );
  for (const c of checks) {
    const d = deliverables.find((f) => f.id === c.deliverableFactId)!.link;
    const k = facts.find((f) => f.id === c.criterionFactId)!.link;
    await tx.execute(sql`insert into quality_check (id, org_id, project_id, subject_kind, deliverable_fact_id, deliverable_fact_key, deliverable_fact_hash, deliverable_fact_label,
                           check_text, criterion_fact_id, criterion_fact_key, criterion_fact_hash, criterion_fact_label, state, origin, created_by)
                         values (app.uuidv7(), ${orgId}, ${projectId}, 'deliverable', ${d.id}, ${d.key}, ${d.hash}, ${d.label}, ${c.check}, ${k.id}, ${k.key}, ${k.hash}, ${k.label},
                           'draft', 'contract', app.user_id())`);
  }
  return { stakeholders: rows.length, messages: messages.length, checks: checks.length };
}

/**
 * Keeps the registers current when a manager opens Today, Plan or Run: code drafts what needs no
 * judgement, and Deputy, when it is set up, is asked once for the evidence that arrived since its
 * last successful run. Safe to repeat: the same evidence asks nothing twice.
 */
export async function prepareRegisters(
  tx: Tx,
  ctx: { orgId: string; userId: string; ai: () => AiSetup },
  projectId: string,
  today: string,
  language: Locale,
): Promise<{ drafted: number; asked: boolean }> {
  if (!(await registersStarted(tx, projectId))) return { drafted: 0, asked: false };
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${projectId} || ':registers', 0))`);
  // The moments that draft a lesson are checked too, by code alone (docs/knowledge-and-archive.md section 13.3).
  const drafted =
    (await draftByCodeAlone(tx, ctx.orgId, projectId, today)) + (await draftMomentLessons(tx, { orgId: ctx.orgId, userId: ctx.userId, pinned: today }, projectId, today));
  const ai = ctx.ai();
  if (!ai.available) return { drafted, asked: false };
  const runs = await draftRuns(tx, projectId);
  // One run at a time: a run still waiting or working is given the evidence first.
  if (runs.some((r) => r.status === 'queued' || r.status === 'running')) return { drafted, asked: false };
  const last = runs.find((r) => r.status === 'done' && r.payload.mode === 'update');
  const since = last?.payload.newest ?? null;
  const evidence = await evidenceSince(tx, projectId, since);
  if (evidence.items.length === 0) return { drafted, asked: false };
  const payload: DraftPayload = { mode: 'update', key: sha256(canonicalJson(evidence.items)), language, newest: evidence.newest, since };
  const queued = (
    await tx.execute<{ id: string }>(
      sql`insert into job (id, org_id, kind, subject_id, requested_by, payload)
          values (app.uuidv7(), ${ctx.orgId}, 'draft_registers', ${projectId}, app.user_id(), ${JSON.stringify(payload)}::jsonb)
          on conflict (subject_id, (payload->>'key')) where kind = 'draft_registers' and status <> 'failed' do nothing
          returning id`,
    )
  ).rows[0];
  return { drafted, asked: !!queued };
}

/** The evidence that arrived after a time (all of it for none), each item named by kind, id and time. */
async function evidenceSince(tx: Tx, projectId: string, since: string | null) {
  const after = since ?? '1970-01-01T00:00:00Z';
  // Times to the microsecond, as the database keeps them, so the newest item is never offered twice.
  const items = (
    await tx.execute<{ kind: string; id: string; at: string }>(
      sql`select kind, id, to_char(at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as at from (
          select 'checkin' as kind, c.id, c.created_at as at from commitment_checkin c
            where c.project_id = ${projectId} and c.note is not null and c.created_at > ${after}::timestamptz
          union all
          select 'comment', m.id, m.created_at from task_comment m where m.project_id = ${projectId} and m.created_at > ${after}::timestamptz
          union all
          select 'decision', d.id, d.decided_at from decision d where d.project_id = ${projectId} and d.status = 'decided' and d.decided_at > ${after}::timestamptz
          union all
          select 'change', o.id, o.updated_at from outgoing o
            where o.project_id = ${projectId} and o.kind = 'change_request' and o.outcome = 'signed' and o.updated_at > ${after}::timestamptz
          union all
          select 'acceptance', a.id, a.updated_at from acceptance a
            where a.project_id = ${projectId} and a.status in ('accepted', 'deemed') and a.updated_at > ${after}::timestamptz
          union all
          select 'joined', m.person_id, m.created_at from project_member m
            where m.project_id = ${projectId} and m.person_id is not null and m.created_at > ${after}::timestamptz) evidence
          order by 3, 1, 2`,
    )
  ).rows.map((r) => ({ kind: r.kind, id: r.id, at: r.at }));
  const newest = items.reduce<string | null>((n, i) => (n === null || i.at > n ? i.at : n), null);
  return { items, newest };
}

/**
 * Code alone (docs/spaces-and-registers.md section 8): an issue for a risk that happened or an
 * assumption proved wrong, linked to it (`became`); a stakeholder row for someone new on the project,
 * once the stakeholder register has started. Returns how many drafts it made. The lesson a decision's
 * outcome drafts is written when the outcome is recorded (routers/decisions.ts, recordOutcome), so
 * there is one path for it.
 */
async function draftByCodeAlone(tx: Tx, orgId: string, projectId: string, today: string): Promise<number> {
  let drafted = 0;
  const became = (
    await tx.execute<{ id: string; kind: RegisterKind; title: string; owner_person_id: string | null }>(
      sql`select e.id, e.kind, e.title, e.owner_person_id from register_entry e
          where e.project_id = ${projectId} and e.state = 'confirmed'
            and ((e.kind = 'risk' and e.status = 'happened') or (e.kind = 'assumption' and e.status = 'proved_wrong'))
            and not exists (select 1 from record_link l where l.from_type = 'register_entry' and l.from_id = e.id and l.relation = 'became')
          order by e.kind, e.number`,
    )
  ).rows;
  for (const e of became) {
    const issue = await insertEntry(tx, orgId, projectId, today, { kind: 'issue', title: e.title, owner: e.owner_person_id, origin: 'entry', fields: emptyFields('issue') });
    await link(tx, orgId, projectId, { type: 'register_entry', id: e.id }, { type: 'register_entry', id: issue }, 'became');
    drafted++;
  }
  const started = (await tx.execute(sql`select 1 from stakeholder where project_id = ${projectId} limit 1`)).rows.length > 0;
  if (started) {
    const everyone = await people(tx, projectId);
    const withRow = new Set(
      (await tx.execute<{ person_id: string }>(sql`select person_id from stakeholder where project_id = ${projectId} and person_id is not null and state <> 'set_aside'`)).rows.map((r) => r.person_id),
    );
    // A person set aside from the register stays out: someone new is someone with no row at all.
    const ever = new Set((await tx.execute<{ person_id: string }>(sql`select person_id from stakeholder where project_id = ${projectId} and person_id is not null`)).rows.map((r) => r.person_id));
    const fresh = stakeholderDrafts(
      everyone.filter((p) => !ever.has(p.id)).map((p) => ({ id: p.id, partyId: p.party_id, roleTitle: p.role_title, projectRole: p.project_role, onProject: p.on_project })),
      withRow,
    );
    for (const r of fresh) {
      await tx.execute(sql`insert into stakeholder (id, org_id, project_id, person_id, party_id, role, state, origin, created_by)
                           values (app.uuidv7(), ${orgId}, ${projectId}, ${r.personId}, ${r.partyId}, ${r.role}, 'draft', 'team', app.user_id())`);
      drafted++;
    }
  }
  return drafted;
}

async function insertEntry(
  tx: Tx,
  orgId: string,
  projectId: string,
  today: string,
  e: {
    kind: RegisterKind;
    title: string;
    owner: string | null;
    origin: 'deputy' | 'entry' | 'decision' | 'checkin';
    fields: Record<string, unknown>;
    refs?: unknown[];
    why?: string | null;
    checkin?: string | null;
    named?: string[];
  },
): Promise<string> {
  const status = e.kind === 'benefit' ? 'planned' : 'open';
  return (
    await tx.execute<{ id: string }>(
      sql`insert into register_entry (id, org_id, project_id, kind, title, owner_person_id, named_person_ids, status, raised_on, fields, refs, why, source_checkin_id,
            state, origin, created_by)
          values (app.uuidv7(), ${orgId}, ${projectId}, ${e.kind}, ${e.title}, ${e.owner}, ${sql.param(e.named ?? [])}::uuid[], ${status}, ${today},
            ${JSON.stringify(parseFields(e.kind, e.fields))}::jsonb, ${JSON.stringify(e.refs ?? [])}::jsonb, ${e.why ?? null}, ${e.checkin ?? null},
            'draft', ${e.origin}, app.user_id())
          returning id`,
    )
  ).rows[0]!.id;
}

type End = { type: 'register_entry' | 'decision' | 'plan_task'; id: string } | { type: 'deliverable'; fact: LiveFact['link'] };

async function link(tx: Tx, orgId: string, projectId: string, from: End, to: End, relation: 'became' | 'raised_in' | 'threatens' | 'depends_on' | 'affects'): Promise<void> {
  const id = (e: End) => (e.type === 'deliverable' ? null : e.id);
  const fact = (e: End) => (e.type === 'deliverable' ? e.fact : null);
  await tx.execute(sql`insert into record_link (id, org_id, project_id, from_type, from_id, from_fact_id, from_fact_key, from_fact_hash, from_fact_label,
                         to_type, to_id, to_fact_id, to_fact_key, to_fact_hash, to_fact_label, relation, created_by)
                       values (app.uuidv7(), ${orgId}, ${projectId}, ${from.type}, ${id(from)}, ${fact(from)?.id ?? null}, ${fact(from)?.key ?? null},
                         ${fact(from)?.hash ?? null}, ${fact(from)?.label ?? null}, ${to.type}, ${id(to)}, ${fact(to)?.id ?? null}, ${fact(to)?.key ?? null},
                         ${fact(to)?.hash ?? null}, ${fact(to)?.label ?? null}, ${relation}, app.user_id())
                       on conflict do nothing`);
}

// Deputy's runs.

/** What Deputy is given: the project's confirmed facts and its people, parties, tasks, calendar and entries, and for a run since last time the evidence. */
async function loadRegistersBrief(tx: Tx, projectId: string, userId: string, language: Locale, pinned: string | undefined, since: string | null | undefined): Promise<RegistersBrief> {
  const base = await loadBrief(tx, projectId, userId, language, pinned);
  const everyone = await people(tx, projectId);
  const parties = (await tx.execute<{ id: string; name: string; kind: PartyKind }>(sql`select id, name, kind from party where project_id = ${projectId} order by created_at, id`)).rows;
  const snapshot = await loadSnapshot(tx, projectId, userId, pinned);
  const obligations = (
    await tx.execute<{ id: string; owed_by: string; label: string }>(
      sql`select id, owed_by, label from due_rule where project_id = ${projectId} and status = 'active' and owed_by <> 'supplier' order by label, id`,
    )
  ).rows;
  const entries = (
    await tx.execute<{ id: string; kind: RegisterKind; title: string; status: string; state: 'draft' | 'confirmed' }>(
      sql`select id, kind, title, status, state from register_entry where project_id = ${projectId} and state <> 'set_aside' order by kind, number nulls last, created_at`,
    )
  ).rows;
  const brief: RegistersBrief = {
    language,
    project: { name: base.project.name, code: base.project.code, client: base.project.client },
    facts: base.facts,
    answers: base.answers,
    findings: base.findings,
    people: everyone.map((p) => ({
      id: p.id,
      name: p.name,
      organisation: p.organisation,
      partyId: p.party_id,
      partyKind: p.party_kind,
      roleTitle: p.role_title,
      projectRole: p.project_role,
      onProject: p.on_project,
    })),
    parties,
    tasks: snapshot.tasks.filter((t) => !t.summary).map((t) => ({ id: t.id, name: t.name, start: t.start, finish: t.finish, milestone: t.milestone })),
    obligations: obligations.map((o) => ({ id: o.id, owedBy: o.owed_by, label: o.label })),
    entries,
  };
  if (since !== undefined) brief.evidence = await loadEvidence(tx, projectId, since);
  return brief;
}

async function loadEvidence(tx: Tx, projectId: string, since: string | null): Promise<RegistersEvidence> {
  const after = since ?? '1970-01-01T00:00:00Z';
  const checkins = (
    await tx.execute<{ id: string; task_id: string; person_id: string; note: string; on: string }>(
      sql`select id, task_id, person_id, note, checked_on::text as on from commitment_checkin
          where project_id = ${projectId} and note is not null and created_at > ${after}::timestamptz order by created_at, id`,
    )
  ).rows;
  const comments = (
    await tx.execute<{ id: string; task_id: string; body: string; on: string }>(
      sql`select c.id, c.task_id, c.body, (c.created_at at time zone p.time_zone)::date::text as on from task_comment c join project p on p.id = c.project_id
          where c.project_id = ${projectId} and c.created_at > ${after}::timestamptz order by c.created_at, c.id`,
    )
  ).rows;
  const decisions = (
    await tx.execute<{ id: string; question: string; choice: string | null; reason: string | null; on: string; kind: string; request: string | null; number: number | null }>(
      sql`select d.id, d.question, (select o->>'label' from jsonb_array_elements(d.options) o where o->>'id' = d.chosen_option limit 1) as choice, d.reason,
                 d.decided_on::text as on, d.kind, c.request, c.number
          from decision d left join change_request c on c.id = d.change_request_id
          where d.project_id = ${projectId} and d.status = 'decided' and d.decided_at > ${after}::timestamptz order by d.decided_at, d.id`,
    )
  ).rows;
  const signed = (
    await tx.execute<{ id: string; number: number; request: string; on: string }>(
      sql`select o.id, c.number, c.request, coalesce(o.outcome_on, o.sent_on)::text as on from outgoing o join change_request c on c.id = o.change_request_id
          where o.project_id = ${projectId} and o.kind = 'change_request' and o.outcome = 'signed' and o.updated_at > ${after}::timestamptz order by o.updated_at, o.id`,
    )
  ).rows;
  const acceptances = (
    await tx.execute<{ id: string; task_id: string; on: string }>(
      sql`select id, task_id, coalesce(accepted_on, deemed_on)::text as on from acceptance
          where project_id = ${projectId} and status in ('accepted', 'deemed') and updated_at > ${after}::timestamptz order by updated_at, id`,
    )
  ).rows;
  const joined = (
    await tx.execute<{ person_id: string }>(
      sql`select person_id from project_member where project_id = ${projectId} and person_id is not null and created_at > ${after}::timestamptz order by created_at`,
    )
  ).rows;
  return {
    checkins: checkins.map((c) => ({ id: c.id, taskId: c.task_id, personId: c.person_id, note: c.note, on: c.on })),
    comments: comments.map((c) => ({ id: c.id, taskId: c.task_id, body: c.body, on: c.on })),
    decisions: decisions.filter((d) => d.kind !== 'request').map((d) => ({ id: d.id, question: d.question, choice: d.choice, reason: d.reason, on: d.on })),
    requests: [
      ...decisions.filter((d) => d.kind === 'request').map((d) => ({ id: d.id, label: d.number === null ? 'CR' : changeLabel(d.number), text: d.request ?? d.question, outcome: d.choice ?? '', on: d.on })),
      ...signed.map((s) => ({ id: s.id, label: changeLabel(s.number), text: s.request, outcome: 'signed', on: s.on })),
    ],
    acceptances: acceptances.map((a) => ({ id: a.id, taskId: a.task_id, on: a.on })),
    joined: joined.map((j) => j.person_id),
  };
}

/** Saves what Deputy drafted and passed the checks: every row a draft, every change a proposal. */
async function saveDrafts(tx: Tx, orgId: string, projectId: string, today: string, brief: RegistersBrief, out: CheckedRegisters): Promise<{ rows: number; proposals: number }> {
  let rows = 0;
  let proposals = 0;
  const facts = await currentFacts(tx, projectId);
  const factLink = (id: string) => facts.find((f) => f.id === id)?.link ?? null;
  const startOf = (taskId: string | null) => (taskId ? (brief.tasks.find((t) => t.id === taskId)?.start ?? null) : null);
  const live = (await tx.execute<{ kind: RegisterKind; title: string }>(sql`select kind, lower(title) as title from register_entry where project_id = ${projectId} and state <> 'set_aside'`)).rows;
  const exists = (kind: RegisterKind, title: string) => live.some((e) => e.kind === kind && e.title === title.toLowerCase());
  const add = async (kind: RegisterKind, e: Parameters<typeof insertEntry>[4] & { title: string }) => {
    if (exists(kind, e.title)) return null;
    live.push({ kind, title: e.title.toLowerCase() });
    rows++;
    return insertEntry(tx, orgId, projectId, today, e);
  };

  for (const r of out.risks) {
    const fields = { likelihood: r.likelihood, impact: r.impact, cause: r.cause, effect: r.effect, response: r.response, earlySign: r.earlySign };
    const id = await add('risk', { kind: 'risk', title: r.title, owner: r.ownerPersonId, origin: 'deputy', fields, refs: r.refs, why: r.why });
    if (id) for (const t of r.taskIds) await link(tx, orgId, projectId, { type: 'register_entry', id }, { type: 'plan_task', id: t }, 'threatens');
  }
  for (const a of out.assumptions) {
    // Code fills the verify-by date with the planned start of the task that rests on it.
    const fields = { restsOn: a.restsOn, whoCanConfirm: a.whoCanConfirm, confirmBy: startOf(a.taskId) };
    const id = await add('assumption', { kind: 'assumption', title: a.title, owner: null, origin: 'deputy', fields, refs: a.refs, why: a.why });
    if (id && a.taskId) await link(tx, orgId, projectId, { type: 'plan_task', id: a.taskId }, { type: 'register_entry', id }, 'depends_on');
  }
  for (const i of out.issues) {
    const fields = { impact: i.impact, action: i.action };
    const id = await add('issue', { kind: 'issue', title: i.title, owner: i.ownerPersonId, origin: i.checkinId ? 'checkin' : 'deputy', fields, refs: i.refs, why: i.why, checkin: i.checkinId });
    if (id && i.taskId) await link(tx, orgId, projectId, { type: 'register_entry', id }, { type: 'plan_task', id: i.taskId }, 'affects');
  }
  for (const d of out.dependencies) {
    // Code fills the needed-by date with the planned start of the task that needs it.
    const fields = { onPartyId: d.onPartyId, onPersonId: d.onPersonId, needed: d.needed, neededBy: startOf(d.taskId), direction: d.direction };
    const id = await add('dependency', { kind: 'dependency', title: d.needed, owner: null, origin: 'deputy', fields, refs: d.refs, why: d.why });
    if (id && d.taskId) await link(tx, orgId, projectId, { type: 'plan_task', id: d.taskId }, { type: 'register_entry', id }, 'depends_on');
  }
  for (const b of out.benefits) {
    const fields = { measure: b.measure, startingValue: null, target: null, targetDate: null };
    const id = await add('benefit', { kind: 'benefit', title: b.title, owner: b.ownerPersonId, origin: 'deputy', fields, refs: b.refs, why: b.why });
    if (id) {
      for (const f of b.deliverableFactIds) {
        const fact = factLink(f);
        if (fact) await link(tx, orgId, projectId, { type: 'register_entry', id }, { type: 'deliverable', fact }, 'depends_on');
      }
    }
  }

  // A lesson's cost or saving is never drafted: Deputy's lessons have no field for it (docs/knowledge-and-archive.md section 13.1).
  for (const l of out.lessons) {
    const fields = { whatHappened: l.whatHappened, learned: l.learned, nextTime: l.nextTime };
    await add('lesson', { kind: 'lesson', title: l.title, owner: null, origin: 'deputy', fields, refs: l.refs, why: l.why });
  }

  // Ratings fill the empty influence and interest of a person's draft row, which then becomes Deputy's
  // with Deputy's reason (code composed it from the team list), or add a row for a group.
  for (const r of out.ratings) {
    if (r.personId) {
      const updated = (
        await tx.execute(sql`update stakeholder set influence = ${r.influence}, interest = ${r.interest}, origin = 'deputy', why = ${r.why}
                             where project_id = ${projectId} and person_id = ${r.personId} and state = 'draft' and origin = 'team'
                               and influence is null and interest is null returning id`)
      ).rows;
      if (updated.length > 0) rows++;
      else if ((await tx.execute(sql`select 1 from stakeholder where project_id = ${projectId} and person_id = ${r.personId} and state <> 'set_aside'`)).rows.length === 0) {
        await tx.execute(sql`insert into stakeholder (id, org_id, project_id, person_id, party_id, influence, interest, why, state, origin, created_by)
                             values (app.uuidv7(), ${orgId}, ${projectId}, ${r.personId}, ${r.partyId}, ${r.influence}, ${r.interest}, ${r.why}, 'draft', 'deputy', app.user_id())`);
        rows++;
      }
    } else if (r.groupName) {
      const known = (await tx.execute(sql`select 1 from stakeholder where project_id = ${projectId} and lower(group_name) = lower(${r.groupName}) and state <> 'set_aside'`)).rows.length > 0;
      if (!known) {
        await tx.execute(sql`insert into stakeholder (id, org_id, project_id, party_id, group_name, influence, interest, why, state, origin, created_by)
                             values (app.uuidv7(), ${orgId}, ${projectId}, ${r.partyId}, ${r.groupName}, ${r.influence}, ${r.interest}, ${r.why}, 'draft', 'deputy', app.user_id())`);
        rows++;
      }
    }
  }

  for (const row of out.matrix) {
    const s = row.subject;
    const fact = s.kind === 'deliverable' ? factLink(s.factId) : null;
    if (s.kind === 'deliverable' && !fact) continue;
    for (const l of row.letters) {
      const inserted = (
        await tx.execute(sql`insert into raci_assignment (id, org_id, project_id, subject_kind, deliverable_fact_id, deliverable_fact_key, deliverable_fact_hash, deliverable_fact_label,
                               task_id, activity, person_id, letter, why, state, origin, created_by)
                             values (app.uuidv7(), ${orgId}, ${projectId}, ${s.kind}, ${fact?.id ?? null}, ${fact?.key ?? null}, ${fact?.hash ?? null}, ${fact?.label ?? null},
                               ${s.kind === 'task' ? s.taskId : null}, ${s.kind === 'activity' ? s.activity : null}, ${l.personId}, ${l.letter}, ${row.why}, 'draft', 'deputy', app.user_id())
                             on conflict (project_id, subject_key, person_id) where state <> 'set_aside' do nothing
                             returning id`)
      ).rows;
      rows += inserted.length;
    }
  }

  for (const m of out.messages) {
    // A message for an obligation code already composed fills that draft's empty fields, and the draft
    // becomes Deputy's, with Deputy's reason.
    if (m.obligationFactId) {
      const own = [...namedNow(await messagesOfDuties(tx, projectId), 'obligation', facts)].flatMap(([id, fact]) => (fact === m.obligationFactId ? [id] : []));
      const filled = (
        await tx.execute(sql`update communication_item
                             set audience_party_id = coalesce(audience_party_id, case when audience_group is null then ${m.audiencePartyId}::uuid end),
                                 audience_group = coalesce(audience_group, case when audience_party_id is null and ${m.audiencePartyId}::uuid is null then ${m.audienceGroup} end),
                                 purpose = coalesce(purpose, ${m.purpose}), channel = coalesce(channel, ${m.channel}), frequency = coalesce(frequency, ${m.frequency}),
                                 owner_person_id = coalesce(owner_person_id, ${m.ownerPersonId}::uuid), origin = 'deputy', why = ${m.why}
                             where id = any(${sql.param(own)}::uuid[]) and state = 'draft' and origin = 'contract' returning id`)
      ).rows;
      if (filled.length > 0) {
        rows++;
        continue;
      }
      if (own.length) continue;
    }
    if ((await tx.execute(sql`select 1 from communication_item where project_id = ${projectId} and lower(what) = lower(${m.what}) and state <> 'set_aside'`)).rows.length > 0) continue;
    const fact = m.obligationFactId ? factLink(m.obligationFactId) : null;
    await tx.execute(sql`insert into communication_item (id, org_id, project_id, what, audience_party_id, audience_group, purpose, frequency, channel, owner_person_id,
                           named_person_ids, kind, obligation_fact_id, obligation_fact_key, obligation_fact_hash, obligation_fact_label, why, state, origin, created_by)
                         values (app.uuidv7(), ${orgId}, ${projectId}, ${m.what}, ${m.audiencePartyId}, ${m.audienceGroup}, ${m.purpose}, ${m.frequency}, ${m.channel},
                           ${m.ownerPersonId}, ${sql.param(m.namedPersonIds)}::uuid[], ${m.kind}, ${fact?.id ?? null}, ${fact?.key ?? null}, ${fact?.hash ?? null},
                           ${fact?.label ?? null}, ${m.why}, 'draft', 'deputy', app.user_id())`);
    rows++;
  }

  // Changes to confirmed entries wait for a manager as proposals, read at the version they changed.
  for (const c of out.changes) {
    const entry = (
      await tx.execute<{ id: string; kind: RegisterKind; fields: Record<string, unknown>; version: number; state: string }>(
        sql`select id, kind, fields, version, state from register_entry where id = ${c.entryId}`,
      )
    ).rows[0];
    if (!entry || entry.state !== 'confirmed') continue;
    const changes: Record<string, unknown> = {};
    if (c.status) changes.status = c.status;
    if (c.ownerPersonId) changes.owner_person_id = c.ownerPersonId;
    if (c.field && c.value && c.field in entry.fields) {
      try {
        changes.fields = parseFields(entry.kind, { ...entry.fields, [c.field]: c.value });
      } catch {
        continue;
      }
    }
    if (Object.keys(changes).length === 0 || !c.why) continue;
    await tx.execute(sql`insert into register_proposal (id, org_id, project_id, subject_table, subject_id, read_version, action, changes, reason, refs, origin, created_by)
                         values (app.uuidv7(), ${orgId}, ${projectId}, 'register_entry', ${entry.id}, ${entry.version}, 'change', ${JSON.stringify(changes)}::jsonb,
                           ${c.why}, ${JSON.stringify(c.refs)}::jsonb, 'deputy', app.user_id())`);
    proposals++;
  }
  return { rows, proposals };
}

/** The log row of a drafting run: counts per kind, never the words. */
async function logRun(tx: Tx, job: ClaimedJob, projectId: string, r: { sent: Sent; status: 'succeeded' | 'failed'; error: string | null; counts: DraftCounts | null; saved?: { rows: number; proposals: number } }) {
  const counts = r.counts;
  const kept = counts ? Object.values(counts).reduce((n, c) => n + c.kept, 0) : 0;
  const dropped = counts ? Object.values(counts).reduce((n, c) => n + c.dropped, 0) : 0;
  await recordAction(tx, {
    jobId: job.id,
    projectId,
    task: 'draft_registers',
    subjectType: 'project',
    subjectId: projectId,
    model: r.sent.model ?? null,
    promptVersion: r.sent.promptVersion ?? null,
    input: r.sent.input,
    status: r.status,
    error: r.error,
    kept,
    dropped,
    usage: r.sent.usage ?? NO_USAGE,
    proposal: r.status === 'succeeded' && counts ? { counts, saved: r.saved ?? null } : undefined,
  });
}

/** Runs one of Deputy's drafting runs. `today` is the pinned date in development and tests. */
export async function runRegistersJob(db: Db, setup: AiSetup, job: ClaimedJob, pinned: string | undefined): Promise<JobOutcome> {
  const projectId = job.subject_id;
  const sent: Sent = {};
  try {
    const payload = (await withContext(db, asJob(job), (tx) => tx.execute<{ payload: DraftPayload }>(sql`select payload from job where id = ${job.id}`))).rows[0]?.payload;
    if (!payload) return { outcome: 'failed', error: 'run.not_found' };
    if (!setup.available) {
      await withContext(db, asJob(job), (tx) => logRun(tx, job, projectId, { sent, status: 'failed', error: 'not_configured', counts: null }));
      return { outcome: 'failed', error: 'run.not_configured' };
    }
    const brief = await withContext(db, asJob(job), (tx) =>
      loadRegistersBrief(tx, projectId, job.requested_by, payload.language, pinned, payload.mode === 'update' ? payload.since : undefined),
    );
    const promptVersion = payload.mode === 'first' ? `${REGISTERS_PROMPT_VERSIONS.first}/first` : `${REGISTERS_PROMPT_VERSIONS.update}/update`;
    Object.assign(sent, { input: brief, model: setup.provider.model, promptVersion });
    const result = payload.mode === 'first' ? await draftRegisters(setup.provider, brief, { effort: setup.effort }) : await updateRegisters(setup.provider, brief, { effort: setup.effort });
    Object.assign(sent, { model: result.model, usage: result.usage });
    await withContext(db, asJob(job), async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${projectId} || ':registers', 0))`);
      const time = (await tx.execute<{ time_zone: string }>(sql`select time_zone from project where id = ${projectId}`)).rows[0]!.time_zone;
      const saved = await saveDrafts(tx, job.org_id, projectId, todayIn(time, pinned), brief, result.output);
      await logRun(tx, job, projectId, { sent, status: 'succeeded', error: null, counts: result.output.counts, saved });
    });
    return { outcome: 'done' };
  } catch (error) {
    if (error instanceof AiError) {
      if (error.retryable && job.attempts < MAX_ATTEMPTS) return { outcome: 'retry', error: `ai.${error.code}`, delaySeconds: backoff(job.attempts) };
      await withContext(db, asJob(job), (tx) => logRun(tx, job, projectId, { sent, status: 'failed', error: error.code, counts: null }));
      return { outcome: 'failed', error: `ai.${error.code}` };
    }
    throw error;
  }
}

/** After its last attempt, a run that stopped is logged as stopped, so the managers see it. */
export async function failRegistersJob(db: Db, job: ClaimedJob, code: string): Promise<void> {
  await withContext(db, asJob(job), (tx) => logRun(tx, job, job.subject_id, { sent: {}, status: 'failed', error: code, counts: null }));
}
