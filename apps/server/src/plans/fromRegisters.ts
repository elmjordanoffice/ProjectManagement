/**
 * The four Phase 1b plans drawn from the registers (docs/spaces-and-registers.md section 13;
 * docs/architecture.md section 3.8.1). Opening one of them, a manager's read composes its draft from
 * the confirmed rows of its register, in the plan's own schema, each row keeping its register row's
 * id; the draft is marked `composed`. An approved version is the frozen copy and is never changed
 * here; the draft is written only when the register says something the approved copy does not.
 */
import { sql, type Tx } from '@almodeer/db';
import {
  composeRegisterPlan,
  samePlanContent,
  summarisePlan,
  parsePlanContent,
  type ItemFields,
  type PlanContent,
  type PlanKind,
  type RaciLetter,
  type RegisterPlanData,
  type RegisterPlanKind,
  type RiskRating,
} from '@almodeer/domain';
import { currentFacts } from '../living/load';

/** The confirmed rows a plan is drawn from, read as a manager. */
export async function registerPlanData(tx: Tx, projectId: string, language: 'en' | 'ar'): Promise<RegisterPlanData> {
  const risks = (
    await tx.execute<{ id: string; title: string; owner: string | null; fields: Record<string, unknown>; origin: string; refs: { kind: string; id: string; label: string }[] }>(
      sql`select e.id, e.title, pe.name as owner, e.fields, e.origin, e.refs from register_entry e left join person pe on pe.id = e.owner_person_id
          where e.project_id = ${projectId} and e.kind = 'risk' and e.state = 'confirmed' order by e.number`,
    )
  ).rows;
  const stakeholders = (
    await tx.execute<{ id: string; name: string; party: string; party_kind: string; role: string | null; influence: 'high' | 'medium' | 'low' | null; origin: string }>(
      sql`select s.id, coalesce(pe.name, s.group_name) as name, pa.name as party, pa.kind as party_kind, s.role, s.influence, s.origin
          from stakeholder s join party pa on pa.id = s.party_id left join person pe on pe.id = s.person_id
          where s.project_id = ${projectId} and s.state = 'confirmed'
          order by pa.kind in ('internal', 'sponsor'), pa.name, coalesce(pe.name, s.group_name)`,
    )
  ).rows;
  const facts = (await currentFacts(tx, projectId)).filter((f) => f.kind === 'deliverable');
  const letters = (
    await tx.execute<{
      subject_key: string; subject_kind: 'deliverable' | 'task' | 'activity'; subject: string; deliverable_fact_id: string | null; task_id: string | null; person_id: string;
      person: string; letter: RaciLetter; origin: string;
    }>(
      sql`select r.subject_key, r.subject_kind, coalesce(r.deliverable_fact_label, t.name, r.activity) as subject, r.deliverable_fact_id, r.task_id, r.person_id,
                 pe.name as person, r.letter, r.origin
          from raci_assignment r join person pe on pe.id = r.person_id left join plan_task t on t.id = r.task_id
          where r.project_id = ${projectId} and r.state = 'confirmed' order by r.created_at, r.id`,
    )
  ).rows;
  const messages = (
    await tx.execute<{ id: string; what: string; audience: string | null; purpose: string | null; frequency: string | null; channel: string | null; owner: string | null; origin: string }>(
      sql`select c.id, c.what, coalesce(pa.name, c.audience_group) as audience, c.purpose, c.frequency, c.channel, pe.name as owner, c.origin
          from communication_item c left join party pa on pa.id = c.audience_party_id left join person pe on pe.id = c.owner_person_id
          where c.project_id = ${projectId} and c.state = 'confirmed' order by c.created_at, c.id`,
    )
  ).rows;
  return {
    language,
    risks: risks.map((r) => ({
      id: r.id,
      title: r.title,
      ownerName: r.owner,
      likelihood: (r.fields.likelihood ?? null) as RiskRating | null,
      impact: (r.fields.impact ?? null) as RiskRating | null,
      response: (r.fields.response ?? null) as string | null,
      earlySign: (r.fields.earlySign ?? null) as string | null,
      origin: r.origin,
      refs: r.refs,
    })),
    stakeholders: stakeholders.map((s) => ({ id: s.id, name: s.name, partyName: s.party, ourSide: s.party_kind === 'internal' || s.party_kind === 'sponsor', role: s.role, influence: s.influence, origin: s.origin })),
    deliverables: facts.map((f) => ({ factId: f.id, key: f.key, name: (f.item.fields as ItemFields<'deliverable'>).title })),
    letters: letters.map((l) => ({
      subjectKey: l.subject_key,
      subjectKind: l.subject_kind,
      subject: l.subject,
      factId: l.deliverable_fact_id,
      taskId: l.task_id,
      personId: l.person_id,
      personName: l.person,
      letter: l.letter,
      origin: l.origin,
    })),
    messages: messages.map((m) => ({ id: m.id, what: m.what, audience: m.audience, purpose: m.purpose, frequency: m.frequency, channel: m.channel, ownerName: m.owner, origin: m.origin })),
  };
}

/**
 * Brings a plan drawn from a register up to its register, for a manager who opens it: the draft is
 * composed from the confirmed rows, replacing an older draft as "Draft again" did, and created only
 * when the register says something the approved copy does not. Reading alone makes no first version of a register that
 * has nothing confirmed: `evenEmpty` is for whoever asked to have it written. Returns the composed content.
 */
export async function composeDraft(tx: Tx, orgId: string, projectId: string, kind: RegisterPlanKind, preferred: 'en' | 'ar', { evenEmpty }: { evenEmpty: boolean }): Promise<PlanContent> {
  let doc = (
    await tx.execute<{ id: string; approved_version_id: string | null }>(
      sql`select id, approved_version_id from plan_document where project_id = ${projectId} and kind = ${kind} for update`,
    )
  ).rows[0];
  const versions = doc
    ? (
        await tx.execute<{ id: string; status: string; content: unknown; run_status: string | null }>(
          sql`select v.id, v.status, v.content, r.status as run_status from plan_version v left join plan_run r on r.id = v.run_id
              where v.document_id = ${doc.id} and v.status in ('draft', 'approved') order by v.number desc`,
        )
      ).rows
    : [];
  const approved = versions.find((v) => v.status === 'approved' && v.id === doc?.approved_version_id);
  const draft = versions.find((v) => v.status === 'draft');
  const language = ((approved?.content ?? draft?.content) as { language?: 'en' | 'ar' } | undefined)?.language ?? preferred;
  const composed = composeRegisterPlan(kind, await registerPlanData(tx, projectId, language));
  const content = JSON.stringify(composed);
  const summarised = summarisePlan(kind, composed);
  const summary = JSON.stringify(summarised);
  // Deputy still filling an old draft: it is left to finish, and composed the next time.
  if (draft?.run_status === 'queued' || draft?.run_status === 'running') return composed;
  const sameAsApproved = approved ? samePlanContent(parsePlanContent(kind, approved.content), composed) : false;
  if (draft) {
    if (!samePlanContent(parsePlanContent(kind, draft.content), composed) || !(await isComposed(tx, draft.id))) {
      await tx.execute(sql`select app.compose_plan_draft(${draft.id}, ${content}::jsonb, ${summary}::jsonb)`);
    }
    return composed;
  }
  if (sameAsApproved || (!approved && !evenEmpty && !summarised.filled)) return composed;
  if (!doc) {
    doc = (
      await tx.execute<{ id: string; approved_version_id: string | null }>(
        sql`insert into plan_document (id, org_id, project_id, kind, created_by) values (app.uuidv7(), ${orgId}, ${projectId}, ${kind}, app.user_id())
            returning id, approved_version_id`,
      )
    ).rows[0]!;
  }
  const created = (
    await tx.execute<{ id: string }>(
      sql`insert into plan_version (id, org_id, project_id, document_id, number, content, summary, composed, created_by)
          values (app.uuidv7(), ${orgId}, ${projectId}, ${doc.id}, (select coalesce(max(number), 0) + 1 from plan_version where document_id = ${doc.id}),
                  ${content}::jsonb, ${summary}::jsonb, true, app.user_id())
          returning id`,
    )
  ).rows[0]!;
  await tx.execute(sql`update plan_document set current_version_id = ${created.id}, updated_at = now(), version = version + 1 where id = ${doc.id}`);
  return composed;
}

async function isComposed(tx: Tx, versionId: string): Promise<boolean> {
  return (await tx.execute<{ composed: boolean }>(sql`select composed from plan_version where id = ${versionId}`)).rows[0]?.composed ?? false;
}

/**
 * The stakeholders of a composed register whose managers' assessment sets out no way to engage them.
 * A composed copy leaves the assessments out, so the second opinion's engagement check reads them
 * here instead, for the managers who run it (docs/architecture.md section 3.8.1). It says nothing of
 * whoever runs the project: they read the second opinion, and nobody is told what is written of them.
 */
export async function unengaged(tx: Tx, ids: readonly string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const engaged = (
    await tx.execute<{ id: string }>(
      sql`select distinct on (a.stakeholder_id) a.stakeholder_id as id, a.approach from stakeholder_assessment a
          where a.stakeholder_id = any(${sql.param([...ids])}::uuid[]) order by a.stakeholder_id, a.assessed_at desc`,
    )
  ).rows.filter((r) => (r as { approach?: string | null }).approach);
  const managers = (
    await tx.execute<{ id: string }>(
      sql`select s.id from stakeholder s join person pe on pe.id = s.person_id join project_member pm on pm.project_id = s.project_id and pm.user_id = pe.user_id
          where s.id = any(${sql.param([...ids])}::uuid[]) and pm.role in ('manager', 'co_manager') and pm.access_ended_at is null`,
    )
  ).rows;
  const has = new Set([...engaged, ...managers].map((r) => r.id));
  return new Set(ids.filter((id) => !has.has(id)));
}

/**
 * A version of the stakeholder register as the reader may read it: without how much they themself can move the project, what
 * they need, how to engage them and why, which stand in a version approved before the registers (docs/prd.md section 3.2). Such
 * a version knows them by their person or, where somebody wrote the line, by their name alone.
 */
export async function withoutOwn(tx: Tx, projectId: string, kind: PlanKind, content: PlanContent): Promise<PlanContent> {
  const { register } = content.sections;
  if (kind !== 'stakeholders' || register?.block !== 'table') return content;
  const me = (
    await tx.execute<{ id: string; name: string; rows: string[] }>(
      sql`select pe.id, pe.name, array(select s.id from stakeholder s where s.person_id = pe.id) as rows from person pe where pe.project_id = ${projectId} and app.is_me(pe.id)`,
    )
  ).rows;
  const own = new Set(me.flatMap((p) => [p.id, p.name, ...p.rows]));
  const rows = register.rows.map((r) => (own.has(r.id) || own.has(r.cells.name ?? '') ? { ...r, cells: { ...r.cells, needs: '', influence: '', engagement: '' }, why: null } : r));
  return { ...content, sections: { ...content.sections, register: { ...register, rows } } };
}
