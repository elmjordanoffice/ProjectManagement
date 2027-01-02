/**
 * New projects (docs/delivery-and-agile.md section 4): who may create one, what the New project
 * sheet offers, creating a project, and, once the contract is read, adding its milestones to the
 * Schedule. Creating goes through app.create_project, which admits whoever the organisation allows
 * and never a guest, and writes the project, our party, the client's party and the project manager in
 * one transaction. In the same one the contract that waits for it moves in (newProject/files.ts), the
 * people of the page's third step are added, and each with an address is invited (section 4.2).
 */
import { sql, type Tx } from '@almodeer/db';
import {
  APPROACH_STORED,
  BUILT_IN_TEMPLATES,
  PROJECT_ROLES,
  TEMPLATE_SETTINGS,
  approachOf,
  itemTitle,
  orgRoleForProjectInvite,
  unnumbered,
  type BuiltInTemplate,
  type DeliveryApproach,
  type ProjectRole,
} from '@almodeer/domain';
import { doneLineText } from '@almodeer/i18n';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { requireManager } from '../access';
import { clauseOf, currentFacts } from '../living/load';
import { fault, log } from '../logger';
import { forgetKept, hasKept, keptFiles, keptSays, openKept, sayDate } from '../newProject/files';
import { POSITION_GAP, todayIn } from '../plan/snapshot';
import { dateAnswer, requireAsked } from '../reading/openDates';
import { queueReading } from '../reading/shared';
import { invite } from '../team/invite';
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
    /** The files that wait for this project, all of those the person has here (`kept`). */
    files: z.array(z.uuid()).max(10).default([]),
    /** Whether everyone with an address is invited with it. */
    invite: z.boolean().default(false),
  })
  .refine((v) => !v.startsOn || !v.finishesOn || v.finishesOn >= v.startsOn, { message: 'finishBeforeStart', path: ['finishesOn'] });

async function canCreate(tx: Tx): Promise<boolean> {
  return (await tx.execute<{ ok: boolean }>(sql`select app.can_create_project() as ok`)).rows[0]?.ok === true;
}

/** A new project's two sides, and whether whoever made it manages it. */
async function sidesOf(tx: Tx, projectId: string): Promise<{ ourPartyId: string; clientPartyId: string | null; joined: boolean }> {
  const parties = (await tx.execute<{ id: string; kind: 'internal' | 'client' }>(sql`select id, kind from party where project_id = ${projectId} order by created_at`)).rows;
  const joined = (await tx.execute<{ ok: boolean }>(sql`select app.manages_project(${projectId}) as ok`)).rows[0]?.ok === true;
  return { ourPartyId: parties.find((p) => p.kind === 'internal')!.id, clientPartyId: parties.find((p) => p.kind === 'client')?.id ?? null, joined };
}

/**
 * A milestone of the contract as the Schedule would hold it: its name, date and clause, from a
 * confirmed fact; and a delivery with a day of its own, where no milestone of the contract is it. Offered on a project made through the New project page, whose Schedule starts from
 * the contract; a project made before step 3f keeps its Schedule exactly as it is (decision E42).
 */
async function contractMilestones(tx: Tx, projectId: string) {
  const made = (await tx.execute<{ made: boolean }>(sql`select created_by is not null as made from project where id = ${projectId}`)).rows[0]?.made === true;
  const all = made ? await currentFacts(tx, projectId) : [];
  const milestones = all.filter((f) => f.item.kind === 'milestone');
  const work = (
    await tx.execute<{ name: string; deadline: string | null; source: string | null; lasts: boolean }>(sql`select name, deadline::text, deadline_source as source, duration > 0 as lasts from plan_task where project_id = ${projectId}`)
  ).rows;
  const tasks = work.filter((t) => !t.lasts);
  // A delivery that stands there as work, or whose day or name is a milestone's, is there already.
  const names = new Set([...milestones.map((f) => itemTitle(f.item)), ...work.filter((t) => t.lasts).map((t) => t.name)].map(unnumbered));
  const days = new Set(milestones.map((f) => f.date));
  const facts = [...milestones, ...all.filter((f) => f.item.kind === 'deliverable' && f.date && !days.has(f.date) && !names.has(unnumbered(itemTitle(f.item))))];
  const client = (
    await tx.execute<{ id: string; name: string }>(sql`select id, name from party where project_id = ${projectId} and kind = 'client' order by created_at limit 1`)
  ).rows[0];
  const offered = facts
    .filter((f) => f.date)
    .map((f) => ({ factId: f.id, name: itemTitle(f.item).trim().slice(0, 300), date: f.date!, clause: clauseOf(f) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
  const called = (name: string, date: string | null) => `${name.trim().toLowerCase()}|${date}`;
  const named = new Set(tasks.map((t) => called(t.name, t.deadline)));
  const kept = new Set(offered.map((m) => called(m.name, m.date)));
  // One that was given another name there still stands for the date of its clause, each for one.
  const renamed = tasks.filter((t) => !kept.has(called(t.name, t.deadline)));
  const standsFor = (m: (typeof offered)[number]) => {
    const at = m.clause ? renamed.findIndex((t) => t.deadline === m.date && t.source === `Clause ${m.clause}`) : -1;
    return at >= 0 && renamed.splice(at, 1).length > 0;
  };
  return {
    client: client ?? null,
    offered: offered.map((m) => ({ ...m, added: named.has(called(m.name, m.date)) || standsFor(m) })),
    // A date the contract gives as a rule, such as "30 days after the start", is added once its rule is confirmed and dated.
    needsRule: facts.filter((f) => !f.date).map((f) => ({ factId: f.id, name: itemTitle(f.item).trim() })),
  };
}

export const newProjectRouter = router({
  /**
   * Whether the person may create a project here, and may name someone else its project manager (section 4.1); and whether a contract
   * of theirs waits for one, which is told without opening it. A new project has no time zone yet, so its dates are counted from today
   * in UTC, on the pinned calendar under test.
   */
  access: orgProcedure.query(({ ctx }) =>
    ctx.run(async (tx) => ({ canCreate: await canCreate(tx), namesManager: ctx.orgRole === 'owner' || ctx.orgRole === 'admin', contractWaits: await hasKept(tx), today: todayIn('UTC', ctx.config.ALMODEER_TODAY) })),
  ),

  /**
   * What the New project page offers: the organisation's name for our side, its active templates by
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
      return { organisation, templates, codes, members, namesManager, deputy: ctx.ai().available, today: todayIn('UTC', ctx.config.ALMODEER_TODAY) };
    }),
  ),

  /** The contract the person chose for their next project here, with its dates and what it says of the project. Null while there is none. */
  kept: orgProcedure.query(async ({ ctx }) => keptSays(await ctx.run(openKept))),

  /** Deletes an annex of it, or with null all of it and its stored files. Returns what is left. */
  forget: orgProcedure.input(z.object({ file: z.uuid().nullable() })).mutation(async ({ ctx, input }) =>
    keptSays(
      await ctx.run(async (tx) => {
        await forgetKept(tx, input.file);
        return keptFiles(tx);
      }),
    ),
  ),

  /** Says what a date is that it leaves open: "05/06/2027" is 5 June or 6 May. Returns what the contract says then. */
  sayDate: orgProcedure.input(dateAnswer).mutation(async ({ ctx, input }) => {
    requireAsked((await keptSays(await ctx.run(keptFiles)))?.open ?? [], input);
    return keptSays(
      await ctx.run(async (tx) => {
        await sayDate(tx, input);
        return keptFiles(tx);
      }),
    );
  }),

  /**
   * Creates the project (section 4.2): app.create_project in one transaction with the contract that
   * waits for it, the people of the third step, each a person on our side or the client's, their
   * invitations, and whether the client takes part in the sprints. If any of it is refused there is no
   * project, and the contract waits as before; an invitation alone may be refused and is then named.
   * Only the project manager adds people, so an owner or admin who names someone else adds none: the
   * project manager does, once it is theirs, and finds the contract there. Where the project was
   * already made with these files, by a second press or in another window, that one is returned.
   */
  create: orgProcedure.input(createInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const already = (await tx.execute<{ id: string | null }>(sql`select app.hold_new_project_files(${sql.param(input.files)}::uuid[]) as id`)).rows[0]!.id;
      if (already) return { projectId: already, ...(await sidesOf(tx, already)), people: [], invited: [], notInvited: [], already: true };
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
      const sides = await sidesOf(tx, projectId);
      const people: { personId: string; partyId: string; name: string; email: string | null; role: ProjectRole }[] = [];
      const invited: string[] = [];
      const notInvited: string[] = [];
      if (sides.joined) {
        for (const person of input.people) {
          const partyId = person.role === 'client_rep' ? sides.clientPartyId : sides.ourPartyId;
          if (!partyId) throw new TRPCError({ code: 'BAD_REQUEST', message: 'clientNeeded' });
          const personId = (
            await tx.execute<{ id: string }>(sql`select app.add_person(${projectId}, ${partyId}, ${person.name}, ${person.roleTitle}, ${person.email}) as id`)
          ).rows[0]!.id;
          people.push({ personId, partyId, name: person.name, email: person.email, role: person.role });
        }
        for (const { name, email, role, partyId } of input.invite ? people : []) {
          if (!email) continue;
          try {
            // Each in a savepoint of its own: one that is refused leaves the project and the others as they are.
            await tx.transaction((one) => invite(one, ctx, { email, orgRole: orgRoleForProjectInvite(role, false), projectId, projectRole: role, partyId: role === 'client_rep' ? partyId : undefined }));
            invited.push(name);
          } catch (error) {
            if (!(error instanceof TRPCError)) log('warn', 'new_project.invitation_failed', fault(error));
            notInvited.push(name);
          }
        }
        if (stored?.cadence && input.clientPart === 'with_client') {
          const s = (await tx.execute<{ version: number; sprint_weeks: number; estimates: string }>(sql`select version, sprint_weeks, estimates from agile_setup where project_id = ${projectId}`))
            .rows[0]!;
          await tx.execute(sql`select app.set_agile_setup(${projectId}, ${s.version}, ${s.sprint_weeks}::smallint, ${s.estimates}, 'with_client', null::uuid, null::uuid)`);
        }
      } else if (input.people.length > 0) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      }
      const files = (await tx.execute<{ n: number }>(sql`select app.move_new_project_files(${projectId}) as n`)).rows[0]!.n;
      // Deputy reads it once, here. For another manager's project that is theirs to ask for.
      if (files > 0 && sides.joined && ctx.ai().available) await queueReading(tx, ctx.orgId, projectId);
      return { projectId, ...sides, people, invited, notInvited, already: false };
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
