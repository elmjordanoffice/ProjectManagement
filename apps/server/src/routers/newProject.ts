/**
 * New projects (docs/delivery-and-agile.md section 4): who may create one, what the New project
 * sheet offers, creating a project, and, once the contract is read, adding its milestones to the
 * Schedule. Creating goes through app.create_project, which admits whoever the organisation allows
 * and never a guest, and writes the project, our party, the client's party and the project manager in
 * one transaction; the people of the sheet's third step are added in the same request, and their
 * invitations and the contract's upload follow as their own requests (section 4.2).
 */
import { sql, type Tx } from '@almodeer/db';
import {
  APPROACH_STORED,
  BUILT_IN_TEMPLATES,
  PROJECT_ROLES,
  TEMPLATE_SETTINGS,
  approachOf,
  itemTitle,
  type BuiltInTemplate,
  type DeliveryApproach,
  type ProjectRole,
} from '@almodeer/domain';
import { doneLineText } from '@almodeer/i18n';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { requireManager } from '../access';
import { clauseOf, currentFacts } from '../living/load';
import { POSITION_GAP, todayIn } from '../plan/snapshot';
import { orgProcedure, router } from '../trpc';

const date = z.iso.date();

/** The roles the sheet's third step offers: anyone but a second project manager, and no vendor, whose party is added on Team afterwards (section 4.5). */
export const NEW_PROJECT_ROLES = PROJECT_ROLES.filter((r): r is Exclude<ProjectRole, 'manager' | 'vendor_rep'> => r !== 'manager' && r !== 'vendor_rep');

const createInput = z
  .object({
    name: z.string().trim().min(1).max(160),
    code: z.string().regex(/^[A-Z]{2,5}$/),
    client: z.string().trim().max(200).nullable(),
    ourParty: z.string().trim().max(200).nullable(),
    startsOn: date.nullable(),
    finishesOn: date.nullable(),
    /** A built-in template's key, or one of the organisation's templates by id. */
    template: z.union([z.enum(BUILT_IN_TEMPLATES), z.uuid()]),
    /** `later`: decide after the contract is read; the project reads as Step by step until then. */
    approach: z.enum(['step_by_step', 'sprints', 'mixed', 'flow', 'later']),
    /** Someone else as the project manager, which only an owner or admin may name; null for the person creating it. */
    managerId: z.uuid().nullable(),
    /** Whether the client takes part in the sprints (section 13), for a project in Sprints, Mixed or Continuous flow. */
    clientPart: z.enum(['our_side', 'with_client']),
    people: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(200),
          email: z.string().trim().toLowerCase().pipe(z.email().max(254)).nullable(),
          roleTitle: z.string().trim().max(200).nullable(),
          role: z.enum(NEW_PROJECT_ROLES),
        }),
      )
      .max(50),
    /** The language a built-in template's definition of done is written in: the person's own. */
    language: z.enum(['en', 'ar']),
  })
  .refine((v) => !v.startsOn || !v.finishesOn || v.finishesOn >= v.startsOn, { message: 'finishBeforeStart', path: ['finishesOn'] });

async function canCreate(tx: Tx): Promise<boolean> {
  return (await tx.execute<{ ok: boolean }>(sql`select app.can_create_project() as ok`)).rows[0]?.ok === true;
}

/**
 * A milestone of the contract as the Schedule would hold it: its name, date and clause, from a
 * confirmed fact. Offered on a project made through the New project sheet, whose Schedule starts from
 * the contract; a project made before step 3f keeps its Schedule exactly as it is (decision E42).
 */
async function contractMilestones(tx: Tx, projectId: string) {
  const made = (await tx.execute<{ made: boolean }>(sql`select created_by is not null as made from project where id = ${projectId}`)).rows[0]?.made === true;
  const facts = made ? (await currentFacts(tx, projectId)).filter((f) => f.item.kind === 'milestone') : [];
  const tasks = (
    await tx.execute<{ name: string; deadline: string | null }>(sql`select name, deadline::text from plan_task where project_id = ${projectId} and duration = 0`)
  ).rows;
  const onSchedule = new Set(tasks.map((t) => `${t.name.trim().toLowerCase()}|${t.deadline}`));
  const client = (
    await tx.execute<{ id: string; name: string }>(sql`select id, name from party where project_id = ${projectId} and kind = 'client' order by created_at limit 1`)
  ).rows[0];
  const offered = facts
    .filter((f) => f.date)
    .map((f) => ({ factId: f.id, name: itemTitle(f.item).trim().slice(0, 300), date: f.date!, clause: clauseOf(f) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
  return {
    client: client ?? null,
    offered: offered.map((m) => ({ ...m, added: onSchedule.has(`${m.name.toLowerCase()}|${m.date}`) })),
    // A date the contract gives as a rule, such as "30 days after the start", is added once its rule is confirmed and dated.
    needsRule: facts.filter((f) => !f.date).map((f) => ({ factId: f.id, name: itemTitle(f.item).trim() })),
  };
}

export const newProjectRouter = router({
  /** Whether the person may create a project here, and may name someone else its project manager (section 4.1). */
  access: orgProcedure.query(({ ctx }) =>
    ctx.run(async (tx) => ({ canCreate: await canCreate(tx), namesManager: ctx.orgRole === 'owner' || ctx.orgRole === 'admin' })),
  ),

  /**
   * What the New project sheet offers: the organisation's name for our side, its active templates by
   * name, line and how the work will run, whether Deputy is on, the codes in use that the person can see, and, for
   * an owner or admin, the members they may name the project manager.
   */
  setup: orgProcedure.query(({ ctx }) =>
    ctx.run(async (tx) => {
      if (!(await canCreate(tx))) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      const organisation = (await tx.execute<{ name: string }>(sql`select name from organisation where id = app.org_id()`)).rows[0]!.name;
      const templates = (
        await tx.execute<{ id: string; name: string; line: string | null; approach: DeliveryApproach; cadence: 'sprints' | 'flow' | null; made_at: string }>(
          sql`select id, name, line, approach, cadence, made_at::text from app.project_templates()`,
        )
      ).rows.map((t) => ({ id: t.id, name: t.name, line: t.line, approach: approachOf({ approach: t.approach, chosenAt: t.made_at, cadence: t.cadence }).choice }));
      const codes = (await tx.execute<{ code: string }>(sql`select code from project`)).rows.map((r) => r.code);
      const namesManager = ctx.orgRole === 'owner' || ctx.orgRole === 'admin';
      const members = namesManager
        ? (
            await tx.execute<{ id: string; name: string; email: string }>(
              sql`select u.id, u.name, u.email from membership m join app_user u on u.id = m.user_id
                  where m.org_id = app.org_id() and m.role <> 'guest' and u.id <> app.user_id() order by u.name, u.id`,
            )
          ).rows
        : [];
      // A new project has no time zone yet, so its dates are offered from today in UTC, on the pinned calendar under test.
      return { organisation, templates, codes, members, namesManager, deputy: ctx.ai().available, today: todayIn('UTC', ctx.config.ALMODEER_TODAY) };
    }),
  ),

  /**
   * Creates the project (section 4.2): app.create_project in one transaction with the people of the
   * third step, each a person on our side or the client's, and whether the client takes part in the
   * sprints. Only the project manager adds people, so an owner or admin who names someone else adds
   * none: the project manager does, once it is theirs. Returns the project, its parties and its people,
   * for the invitations and the upload that follow.
   */
  create: orgProcedure.input(createInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const builtIn = (BUILT_IN_TEMPLATES as readonly string[]).includes(input.template) ? TEMPLATE_SETTINGS[input.template as BuiltInTemplate] : null;
      const stored = input.approach === 'later' ? null : APPROACH_STORED[input.approach];
      const lines = builtIn && stored?.cadence ? builtIn.definitionOfDone.map((l) => doneLineText(input.language, l)) : null;
      const projectId = (
        await tx.execute<{ id: string }>(
          sql`select app.create_project(${input.name}, ${input.code}, ${input.client}, ${input.ourParty}, ${input.startsOn}::date, ${input.finishesOn}::date,
                                        ${stored?.approach ?? null}::delivery_approach, ${input.template}, ${input.managerId}::uuid,
                                        ${lines ? JSON.stringify(lines) : null}::jsonb, ${builtIn ? (stored?.cadence ?? null) : null}) as id`,
        )
      ).rows[0]!.id;
      const parties = (
        await tx.execute<{ id: string; kind: 'internal' | 'client' }>(sql`select id, kind from party where project_id = ${projectId} order by created_at`)
      ).rows;
      const ours = parties.find((p) => p.kind === 'internal')!.id;
      const client = parties.find((p) => p.kind === 'client')?.id ?? null;
      const manages = (await tx.execute<{ ok: boolean }>(sql`select app.manages_project(${projectId}) as ok`)).rows[0]?.ok === true;
      const people: { personId: string; partyId: string; email: string | null; role: ProjectRole }[] = [];
      if (manages) {
        for (const person of input.people) {
          const partyId = person.role === 'client_rep' ? client : ours;
          if (!partyId) throw new TRPCError({ code: 'BAD_REQUEST', message: 'clientNeeded' });
          const personId = (
            await tx.execute<{ id: string }>(sql`select app.add_person(${projectId}, ${partyId}, ${person.name}, ${person.roleTitle}, ${person.email}) as id`)
          ).rows[0]!.id;
          people.push({ personId, partyId, email: person.email, role: person.role });
        }
        if (stored?.cadence && input.clientPart === 'with_client') {
          const s = (await tx.execute<{ version: number; sprint_weeks: number; estimates: string }>(sql`select version, sprint_weeks, estimates from agile_setup where project_id = ${projectId}`))
            .rows[0]!;
          await tx.execute(sql`select app.set_agile_setup(${projectId}, ${s.version}, ${s.sprint_weeks}::smallint, ${s.estimates}, 'with_client', null::uuid, null::uuid)`);
        }
      } else if (input.people.length > 0) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      }
      return { projectId, ourPartyId: ours, clientPartyId: client, people, joined: manages };
    }),
  ),

  /**
   * "Add the contract's milestones" (section 4.6), for the managers: one milestone per confirmed
   * milestone fact with a date, each marked when the Schedule already holds it; facts dated by a rule
   * are listed apart. Nothing comes from a fact not confirmed.
   */
  contractMilestones: orgProcedure.input(z.object({ projectId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      return contractMilestones(tx, input.projectId);
    }),
  ),

  /**
   * Adds the milestones chosen from the preview at the foot of the Schedule, under no phase: each of
   * duration 0, its deadline and the clause it comes from, owed to the client's party. One change: it
   * returns the new tasks and their versions, which the import's undo takes back out.
   */
  addContractMilestones: orgProcedure.input(z.object({ projectId: z.uuid(), factIds: z.array(z.uuid()).min(1).max(200) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      // Two presses at once, as a double submit makes, take turns: the second reads what the first added and is refused as out of date.
      await tx.execute(sql`select 1 from project where id = ${input.projectId} for no key update`);
      const { client, offered } = await contractMilestones(tx, input.projectId);
      const chosen = offered.filter((m) => input.factIds.includes(m.factId) && !m.added);
      if (chosen.length !== new Set(input.factIds).size) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
      const last = (await tx.execute<{ max: number | null }>(sql`select max(position) as max from plan_task where project_id = ${input.projectId} and parent_id is null`)).rows[0]?.max;
      const tasks: { taskId: string; version: number }[] = [];
      for (const [i, m] of chosen.entries()) {
        const position = (last ?? -POSITION_GAP) + (i + 1) * POSITION_GAP;
        const row = (
          await tx.execute<{ id: string; version: number }>(
            sql`insert into plan_task (id, org_id, project_id, parent_id, position, name, duration, deadline, deadline_source, owed_to_party_id, created_by)
                values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, null, ${position}, ${m.name}, 0, ${m.date}::date,
                        ${m.clause ? `Clause ${m.clause}` : null}, ${client?.id ?? null}::uuid, ${ctx.userId}) returning id, version`,
          )
        ).rows[0]!;
        tasks.push({ taskId: row.id, version: row.version });
      }
      return { tasks };
    }),
  ),
});
