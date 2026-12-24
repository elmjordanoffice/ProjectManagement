/**
 * The contract's finish date, changed by what both sides agreed (docs/ui/pages/sheets-states.md section 12). It is kept as a
 * decision with who agreed for the client and what was agreed; the project and its key milestone then work to the date
 * agreed, and the contract's own date stays in the decision, beside it.
 */
import type { DecisionOption } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { formatDate, interpolate, settingsPageWords, type Locale } from '@almodeer/i18n';
import { TRPCError } from '@trpc/server';
import { requireProjectManager } from '../access';
import { optionsOf } from '../decisions/load';
import { decide, type Acting } from '../decisions/record';
import { todayOf } from '../living/load';
import { computePlan, readPlan } from '../plan/snapshot';

export interface AgreedFinish {
  decisionId: string;
  /** The day it was agreed. */
  agreedOn: string;
  /** The contract's own date, and where the contract says it. */
  contract: { on: string; source: string | null };
}

/** The agreed change the project's finish date rests on now, for those who read its decision; null while the contract's own date stands. */
export async function agreedFinishOf(tx: Tx, projectId: string, finishesOn: string | null): Promise<AgreedFinish | null> {
  if (!finishesOn) return null;
  const rows = (
    await tx.execute<{ id: string; options: unknown; decided_on: string }>(
      sql`select id, options, decided_on::text from decision
          where project_id = ${projectId} and status = 'decided' and chosen_option = 'agreed_date' order by decided_at desc limit 1`,
    )
  ).rows;
  const options = rows[0] ? optionsOf(rows[0]) : [];
  const said = (id: string) => options.find((o) => o.id === id)?.words;
  const contract = said('contract_date');
  if (said('agreed_date')?.date !== finishesOn || !contract?.date) return null;
  return { decisionId: rows[0]!.id, agreedOn: rows[0]!.decided_on, contract: { on: contract.date, source: contract.source ?? null } };
}

export interface AgreeingFinish {
  projectId: string;
  version: number;
  finishesOn: string;
  /** Who agreed for the client: someone on the project, or a name. */
  agreedBy: { personId: string } | { name: string };
  /** What was agreed, and where. */
  said: string;
  language: Locale;
}

const bad = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });

/** Records the change and moves the date, as one: the project manager's alone. */
export async function agreeFinish(tx: Tx, who: Acting, input: AgreeingFinish): Promise<{ version: number; decisionId: string }> {
  await requireProjectManager(tx, input.projectId);
  const project = (
    await tx.execute<{ name: string; starts_on: string | null; finishes_on: string | null; approach: string; client: string | null; version: number }>(
      sql`select p.name, p.starts_on::text, p.finishes_on::text, p.approach, p.version,
                 (select pa.name from party pa where pa.project_id = p.id and pa.kind = 'client' order by pa.created_at limit 1) as client
          from project p where p.id = ${input.projectId}`,
    )
  ).rows[0]!;
  if (project.version !== input.version) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
  const was = project.finishes_on;
  if (!was || !project.client) throw bad('noContractDate');
  if (input.finishesOn === was) throw bad('sameDate');
  if (project.starts_on && input.finishesOn < project.starts_on) throw bad('finishBeforeStart');
  const today = await todayOf(tx, input.projectId, who.pinned);
  if ((await tx.execute<{ done: boolean }>(sql`select done from app.key_date_done(${input.projectId})`)).rows[0]?.done) throw bad('finished');
  // The key milestone, as the forecast picks it (keyTaskOf): the last planned of those due on the project's finish date.
  const plan = await readPlan(tx, input.projectId, who.userId);
  const key = plan
    ? computePlan(plan, today)
        .snapshot.tasks.filter((t) => t.milestone && !t.summary && t.deadline === was)
        .sort((a, b) => b.finish.localeCompare(a.finish))[0]
    : undefined;
  const person =
    'personId' in input.agreedBy
      ? (await tx.execute<{ id: string; name: string }>(sql`select id, name from person where id = ${input.agreedBy.personId} and project_id = ${input.projectId}`)).rows[0]
      : null;
  if (person === undefined) throw bad('personNotFound');
  const agreed = person?.name ?? (input.agreedBy as { name: string }).name;

  const before = await agreedFinishOf(tx, input.projectId, was);
  const contract = before?.contract ?? { on: was, source: key?.deadlineSource ?? null };
  const options: DecisionOption[] = [
    { id: 'agreed_date', label: 'agreed_date', origin: 'code', consequence: null, words: { date: input.finishesOn, who: agreed, client: project.client } },
    { id: 'contract_date', label: 'contract_date', origin: 'code', consequence: null, words: { date: contract.on, ...(contract.source ? { source: contract.source } : null) } },
  ];
  const w = settingsPageWords(input.language).agreed.record;
  const made = (
    await tx.execute<{ id: string; version: number }>(
      sql`insert into decision (id, org_id, project_id, kind, question, task_id, involved_person_ids, options, raised_on, created_by)
          values (app.uuidv7(), ${who.orgId}, ${input.projectId}, 'general', ${interpolate(w.question, { milestone: key?.name ?? project.name })}, ${key?.id ?? null}, ${sql.param(person ? [person.id] : [])}::uuid[],
                  ${JSON.stringify(options)}::jsonb, ${today}, app.user_id())
          returning id, version`,
    )
  ).rows[0]!;
  await decide(tx, who, { ...made, optionId: 'agreed_date', reason: input.said, agreedWith: person ? [person.id] : [], lookBackOn: null, language: input.language });
  if (key) {
    await tx.execute(
      sql`update plan_task set deadline = ${input.finishesOn}, deadline_source = ${interpolate(w.source, { date: formatDate(input.language, `${today}T00:00:00Z`) })}, alt_deadline = null, alt_deadline_source = null, version = version + 1, updated_at = now()
          where id = ${key.id}`,
    );
  }
  const { version } = (
    await tx.execute<{ version: number }>(
      sql`select app.update_project_details(${input.projectId}, ${project.name}, ${project.client}, ${project.starts_on}::date, ${input.finishesOn}::date,
                                            ${project.approach}::delivery_approach, ${input.version}) as version`,
    )
  ).rows[0]!;
  return { version, decisionId: made.id };
}
