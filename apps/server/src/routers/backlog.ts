/**
 * Plan → Backlog (docs/delivery-and-agile.md sections 6, 8.2 and 13): the ordered backlog of epics,
 * stories, bugs and tasks; estimates; sprints and releases of items; sharing with a party; the
 * product owner's answers; and the client's product owner's view, order and requests.
 *
 * Who may call each route (the database refuses anyone else as well, docs/architecture.md section 4.1):
 * - page, item: those who read the plan (the managers, team members, the sponsor);
 * - add: the managers, the team lead and the product owner on our side, any kind; a team member a bug;
 * - edit: the managers, the team lead and the product owner on our side;
 * - estimate, plan: the managers and the team lead;
 * - move: the managers, the team lead and the product owner on our side;
 * - setRelease, importing from Jira (routers/jira.ts): the managers;
 * - share, unshare, requestToBacklog: the project manager;
 * - accept: the product owner (the client's, for the items shared with their party), or the project
 *   manager while none is named;
 * - recordAcceptance: the managers, for the client's product owner;
 * - shared: a client or vendor representative, for the items shared with their party;
 * - moveShared, ask: the client's product owner.
 */
import { sql, type Tx } from '@almodeer/db';
import {
  amountOf,
  backlogGroups,
  backlogSentence,
  BACKLOG_MOVES,
  countUnit,
  kindsToAdd,
  projectDayOf,
  releaseBars,
  wholeOf,
  type ColumnCategory,
  type ItemKind,
} from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import {
  agileFacts,
  backlogItems,
  comingSprint,
  currentSprint,
  forbidUnless,
  forecastsOf,
  loadAgile,
  requireSprints,
  velocityChartOf,
  velocityOf,
  type AgileData,
  releaseLeftOf,
} from '../agile/load';
import { ADDED_KINDS, addBacklogItem } from '../agile/addItem';
import { orderFor, placeFor } from '../agile/order';
import { presenter, sprintRef, stuckToday } from '../agile/present';
import { askRequest } from '../decisions/requests';
import { projectClock } from '../plan/clock';
import { todayIn } from '../plan/snapshot';
import { orgProcedure, router } from '../trpc';

const projectInput = z.object({ projectId: z.uuid() });
const itemInput = projectInput.extend({ taskId: z.uuid(), version: z.number().int() });
const criteriaInput = z.array(z.string().trim().min(1).max(300)).max(12);
/** A move in the backlog: one of the menu's moves, or a place in the item's group for a drag. */
const moveInput = projectInput
  .extend({ taskId: z.uuid(), move: z.enum(BACKLOG_MOVES).optional(), to: z.number().int().min(0).max(9999).optional() })
  .refine((v) => (v.move === undefined) !== (v.to === undefined), { message: 'oneMove' });

/** What the reader may do on Plan → Backlog (sections 3.4 and 5.5; decision E49). */
export function backlogCan(data: Pick<AgileData, 'facts' | 'setup'>, clientProductOwner: boolean) {
  const f = data.facts;
  const ourProductOwner = f.productOwner && !f.guest;
  return {
    add: kindsToAdd({ manager: f.manages, teamLead: f.runsSprints, productOwner: ourProductOwner, teamMember: f.role === 'team' }),
    addEpic: f.runsSprints || ourProductOwner,
    edit: f.runsSprints || ourProductOwner,
    order: f.runsSprints || ourProductOwner,
    estimate: f.runsSprints,
    plan: f.runsSprints,
    setRelease: f.manages,
    share: f.projectManager,
    accept: ourProductOwner || (data.setup.productOwnerId === null && f.projectManager),
    recordAcceptance: f.manages && clientProductOwner,
    importJira: f.manages,
  };
}

/** Whether the product owner is the client's representative, while the client takes part. */
async function productOwnerIsClient(tx: Tx, data: AgileData): Promise<boolean> {
  if (data.setup.clientPart !== 'with_client' || !data.setup.productOwnerId) return false;
  const row = (
    await tx.execute<{ client: boolean }>(
      sql`select exists (select 1 from person pe join party pa on pa.id = pe.party_id where pe.id = ${data.setup.productOwnerId} and pa.kind = 'client') as client`,
    )
  ).rows[0];
  return row?.client ?? false;
}

/** Whose answer finished work waits for, and what the reader may do about it: give it themselves, record what the client's product owner said, or neither. */
export async function acceptanceOf(tx: Tx, data: AgileData): Promise<{ productOwner: { id: string; name: string } | null; can: 'answer' | 'record' | null }> {
  const { productOwnerId: id } = data.setup;
  const can = backlogCan(data, await productOwnerIsClient(tx, data));
  return { productOwner: id ? { id, name: data.people.get(id) ?? '' } : null, can: can.accept ? 'answer' : can.recordAcceptance ? 'record' : null };
}

/**
 * The items listed in the same group as an item, as Plan → Backlog shows them, in the backlog's order:
 * the current sprint, the next one, "Not in a sprint" (which also lists the items of a sprint planned
 * further ahead), or Done. A move follows what is shown, so Move up and Move down never skip a row that
 * sits next to the item on screen.
 */
function groupOf(data: AgileData, itemId: string): string[] {
  const groups = backlogGroups(
    backlogItems(data).map((i) => ({ id: i.id, rank: i.rank!, kind: i.kind as Exclude<ItemKind, 'epic'>, sprintId: i.sprintId, category: i.status })),
    { current: currentSprint(data)?.id ?? null, next: comingSprint(data)?.id ?? null },
  );
  const group = [groups.current, groups.next, groups.notInSprint, groups.done].find((g) => g.some((i) => i.id === itemId));
  if (!group) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return group.map((i) => i.id);
}

/** A release's display parts. */
const releaseRefOf = (r: AgileData['releases'][number]) => ({ id: r.id, number: r.number, name: r.name });

export const backlogRouter = router({
  /** Plan → Backlog for those who read the plan: the sentence, the release bars, the groups, the epics and the releases. */
  page: orgProcedure.input(projectInput).query(({ ctx, input }) => {
    const readAt = Date.now();
    return ctx.run(async (tx) => {
      const data = await loadAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const present = presenter(data, await stuckToday(tx, data));
      const items = backlogItems(data);
      const current = currentSprint(data);
      const next = comingSprint(data);
      const out = new Map(items.map((i) => [i.id, present(i)]));
      const groups = backlogGroups(
        items.map((i) => ({ id: i.id, rank: i.rank!, kind: i.kind as Exclude<ItemKind, 'epic'>, sprintId: i.sprintId, category: i.status })),
        { current: current?.id ?? null, next: next?.id ?? null },
      );
      const listed = (rows: { id: string }[]) => rows.map((r) => out.get(r.id)!);
      const forecasts = forecastsOf(data);
      const velocity = velocityOf(data);
      const first = forecasts.find((f) => f.case !== 'delivered') ?? null;
      const dueOf = (milestoneId: string) => data.releases.find((r) => r.milestone?.id === milestoneId)?.milestone?.due ?? null;
      const releaseOf = new Map(data.releases.map((r) => [r.id, r]));
      const epics = data.items
        .filter((i) => i.kind === 'epic')
        .map((e) => {
          const own = items.filter((i) => i.epicId === e.id);
          const unit = countUnit(own, data.setup.estimates);
          const counts = new Map<string, number>();
          for (const i of own) if (i.releaseId) counts.set(i.releaseId, (counts.get(i.releaseId) ?? 0) + 1);
          const most = [...counts].sort((a, b) => b[1] - a[1] || (releaseOf.get(a[0])!.number - releaseOf.get(b[0])!.number))[0];
          return {
            id: e.id,
            name: e.name,
            parentId: e.parentId,
            version: e.version,
            unit,
            done: amountOf(wholeOf(own.filter((i) => i.status === 'done'), unit), unit),
            scope: amountOf(wholeOf(own, unit), unit),
            unestimated: own.filter((i) => i.estimateTenths === null).length,
            release: most ? releaseRefOf(releaseOf.get(most[0])!) : null,
            // Whether nothing of it is in another release, or in none.
            wholeInRelease: !!most && most[1] === own.length,
            items: own.map((i) => out.get(i.id)!),
          };
        });
      return {
        readAt,
        today: data.today,
        approach: data.approach,
        estimates: data.setup.estimates,
        definitionOfDone: data.setup.definitionOfDone,
        can: backlogCan(data, await productOwnerIsClient(tx, data)),
        sentence: backlogSentence(items.map((i) => ({ category: i.status })), first ? { name: first.name, likely: first.likely } : null),
        firstRelease: first ? { number: first.number, name: data.releases.find((r) => r.id === first.releaseId)!.name } : null,
        bars: releaseBars(forecasts, dueOf).map((b) => ({ ...b, release: releaseRefOf(releaseOf.get(b.releaseId)!) })),
        groups: {
          current: current ? { sprint: sprintRef(current), items: listed(groups.current) } : null,
          next: next ? { sprint: sprintRef(next), items: listed(groups.next) } : null,
          notInSprint: listed(groups.notInSprint),
          done: listed(groups.done),
        },
        epics,
        releases: data.releases.map((r) => ({
          ...releaseRefOf(r),
          milestone: r.milestone,
          plannedOn: r.plannedOn,
          deliveredOn: r.deliveredOn,
          version: r.version,
          forecast: forecasts.find((f) => f.releaseId === r.id)!,
          items: items.filter((i) => i.releaseId === r.id).length,
          left: releaseLeftOf(data, r.id),
        })),
        velocity,
        velocityChart: velocityChartOf(velocity),
        sprints: data.sprints.filter((s) => s.state === 'planned' || s.state === 'active').map(sprintRef),
        phases: data.phases.map((p) => ({ id: p.id, name: p.name })),
        parties: data.parties,
        shares: data.shares,
        milestones: (
          await tx.execute<{ id: string; name: string; due: string | null; source: string | null }>(
            sql`select id, name, deadline::text as due, deadline_source as source from plan_task
                where project_id = ${input.projectId} and duration = 0 and kind = 'task' order by deadline nulls last, position`,
          )
        ).rows,
      };
    });
  }),

  /**
   * One item, for its sheet: its kind, epic, estimate, criteria, sprint, release, column and the product
   * owner's answer; and, for an item imported from Jira, its key, the sprints it was in in Jira and the
   * day Jira says it was done, which counts in no sprint here (section 16.2).
   */
  item: orgProcedure.input(projectInput.extend({ taskId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const item = backlogItems(data).find((i) => i.id === input.taskId);
      if (!item) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const column = data.columns.find((c) => c.id === item.columnId) ?? null;
      const jira = (
        await tx.execute<{ key: string; sprints: string[]; done_on: string | null; imported_at: Date }>(
          sql`select key, sprints, done_on::text, imported_at from app.jira_item(${input.taskId})`,
        )
      ).rows[0];
      return {
        jira: jira ? { key: jira.key, sprints: jira.sprints, doneOn: jira.done_on, importedOn: projectDayOf(await projectClock(tx, input.projectId, ctx.config.ALMODEER_TODAY), jira.imported_at) } : null,
        item: presenter(data, await stuckToday(tx, data))(item),
        column,
        parentId: data.items.find((i) => i.id === item.id)!.parentId,
        definitionOfDone: data.setup.definitionOfDone,
        can: backlogCan(data, await productOwnerIsClient(tx, data)),
      };
    }),
  ),

  /** Adds an item or an epic: a story, bug or task at the top of "Not in a sprint", or, from a team member, a bug at the foot. */
  add: orgProcedure
    .input(projectInput.extend({ kind: z.enum(ADDED_KINDS), name: z.string().trim().min(1).max(300), parentId: z.uuid().nullable(), criteria: criteriaInput.default([]) }))
    .mutation(({ ctx, input }) =>
      ctx.run((tx) => addBacklogItem(tx, ctx.config.ALMODEER_TODAY, input)),
    ),

  /** Changes an item's or an epic's name, kind, epic and acceptance criteria. */
  edit: orgProcedure
    .input(itemInput.extend({ kind: z.enum(ADDED_KINDS), name: z.string().trim().min(1).max(300), parentId: z.uuid().nullable(), criteria: criteriaInput }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const f = await agileFacts(tx, input.projectId);
        requireSprints(f.works);
        const row = (
          await tx.execute<{ version: number }>(
            sql`select version from app.save_backlog_item(${input.projectId}, ${input.taskId}, ${input.version}, ${input.kind}::task_kind, ${input.name}, ${input.parentId}::uuid,
                                                         ${JSON.stringify(input.criteria)}::jsonb, ${todayIn(f.timeZone, ctx.config.ALMODEER_TODAY)}::date)`,
          )
        ).rows[0]!;
        return { version: row.version };
      }),
    ),

  /** The team's estimate, in points from 0 to 100 with one decimal, or none. */
  estimate: orgProcedure
    .input(itemInput.extend({ estimate: z.number().min(0).max(100).nullable() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const version = (await tx.execute<{ v: number }>(sql`select app.estimate_item(${input.taskId}, ${input.version}, ${input.estimate}::numeric) as v`)).rows[0]!.v;
        return { version };
      }),
    ),

  /** Puts an item in a planned or active sprint, or back in the backlog. */
  plan: orgProcedure.input(itemInput.extend({ sprintId: z.uuid().nullable() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const version = (await tx.execute<{ v: number }>(sql`select app.plan_item(${input.taskId}, ${input.version}, ${input.sprintId}::uuid) as v`)).rows[0]!.v;
      return { version };
    }),
  ),

  /** The release an item is planned for, or none: the managers, because a release answers to the contract. */
  setRelease: orgProcedure.input(itemInput.extend({ releaseId: z.uuid().nullable() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const f = await agileFacts(tx, input.projectId);
      requireSprints(f.works);
      forbidUnless(f.manages);
      // What a release delivered is settled: nothing is added to it afterwards (docs/delivery-and-agile.md section 8.3).
      if (input.releaseId) {
        const into = (
          await tx.execute<{ delivered: boolean }>(
            sql`select delivered_on is not null as delivered from release where id = ${input.releaseId} and project_id = ${input.projectId} for share`,
          )
        ).rows[0];
        if (!into) throw new TRPCError({ code: 'NOT_FOUND' });
        if (into.delivered) throw new TRPCError({ code: 'BAD_REQUEST', message: 'alreadyDelivered' });
      }
      const rows = (
        await tx.execute<{ version: number }>(
          sql`update plan_task set release_id = ${input.releaseId}::uuid, updated_at = now(), version = version + 1
              where id = ${input.taskId} and project_id = ${input.projectId} and version = ${input.version} and backlog_rank is not null returning version`,
        )
      ).rows;
      if (!rows[0]) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
      return { version: rows[0].version };
    }),
  ),

  /**
   * Move up, down, to the top or to the bottom of the item's group, from its menu or the keyboard
   * (`move`), or to a place in its group by a drag on a pointer (`to`): one call, and nothing outside
   * the items that change places moves. `at` is told once it is kept: a page read from then on (`readAt`) has it.
   */
  move: orgProcedure.input(moveInput).mutation(async ({ ctx, input }) => {
    const moved = await ctx.run(async (tx) => {
      const data = await loadAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      forbidUnless(data.facts.runsSprints || (data.facts.productOwner && !data.facts.guest));
      const group = groupOf(data, input.taskId);
      const ids = input.move ? orderFor(group, input.taskId, input.move) : placeFor(group, input.taskId, input.to!);
      if (ids) await tx.execute(sql`select app.order_backlog(${input.projectId}, ${sql.param(ids)}::uuid[])`);
      return ids !== null;
    });
    return { moved, at: Date.now() };
  }),

  /** Shares an item, an epic or a release with a client or vendor party, once for what is added to it later. */
  share: orgProcedure
    .input(projectInput.extend({ partyId: z.uuid(), subject: z.enum(['item', 'epic', 'release']), id: z.uuid() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const id = (await tx.execute<{ id: string }>(sql`select app.share_backlog(${input.projectId}, ${input.partyId}, ${input.subject}, ${input.id}) as id`)).rows[0]!.id;
        return { id };
      }),
    ),

  unshare: orgProcedure.input(projectInput.extend({ shareId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await tx.execute(sql`select app.unshare_backlog(${input.shareId})`);
      return { ok: true as const };
    }),
  ),

  /** The product owner accepts or returns a done item; returning needs a reason and moves it back to the first column in progress. */
  accept: orgProcedure
    .input(projectInput.extend({ taskId: z.uuid(), outcome: z.enum(['accepted', 'returned']), reason: z.string().trim().max(500).nullable() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const f = await agileFacts(tx, input.projectId);
        requireSprints(f.works);
        if (input.outcome === 'returned' && !input.reason) throw new TRPCError({ code: 'BAD_REQUEST', message: 'reasonRequired' });
        const id = (
          await tx.execute<{ id: string }>(
            sql`select app.accept_item(${input.taskId}, ${input.outcome}, ${input.reason}, ${todayIn(f.timeZone, ctx.config.ALMODEER_TODAY)}::date) as id`,
          )
        ).rows[0]!.id;
        return { id };
      }),
    ),

  /** Takes back one's own "accepted", within the hour and while it is the last answer on the item: the undo of a slip. */
  takeBackAcceptance: orgProcedure.input(projectInput.extend({ id: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await tx.execute(sql`select app.take_back_acceptance(${input.id})`);
      return { ok: true as const };
    }),
  ),

  /** A manager records the client's product owner's answer said in the review, by email or by letter; it never counts as their own tap. */
  recordAcceptance: orgProcedure
    .input(
      projectInput.extend({
        taskId: z.uuid(),
        outcome: z.enum(['accepted', 'returned']),
        reason: z.string().trim().max(500).nullable(),
        evidence: z.enum(['said_in_review', 'email', 'letter']),
        note: z.string().trim().max(500).nullable(),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const f = await agileFacts(tx, input.projectId);
        requireSprints(f.works);
        if (input.outcome === 'returned' && !input.reason) throw new TRPCError({ code: 'BAD_REQUEST', message: 'reasonRequired' });
        const id = (
          await tx.execute<{ id: string }>(
            sql`select app.record_item_acceptance(${input.taskId}, ${input.outcome}, ${input.reason}, ${input.evidence}, ${input.note || null}, null,
                                                  ${todayIn(f.timeZone, ctx.config.ALMODEER_TODAY)}::date) as id`,
          )
        ).rows[0]!.id;
        return { id };
      }),
    ),

  /** A client request decided in scope becomes a story at the foot of the backlog, shared with the party it came from. */
  requestToBacklog: orgProcedure.input(projectInput.extend({ requestId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const f = await agileFacts(tx, input.projectId);
      requireSprints(f.works);
      const id = (await tx.execute<{ id: string }>(sql`select app.request_to_backlog(${input.requestId}, ${todayIn(f.timeZone, ctx.config.ALMODEER_TODAY)}::date) as id`)).rows[0]!.id;
      return { id };
    }),
  ),

  /** Whether a request on a project whose work runs in sprints can become a backlog item now, being in scope or a change both sides signed, and whether it has. */
  requestState: orgProcedure.input(projectInput.extend({ requestId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const f = await agileFacts(tx, input.projectId);
      if (!f.works || !f.manages) return { offered: false, added: null as { id: string; name: string } | null, inScope: false, signed: false };
      const row = (
        await tx.execute<{ in_scope: boolean; signed: boolean; added_id: string | null; added_name: string | null; origin: string }>(
          sql`select exists (select 1 from decision d where d.change_request_id = c.id and d.status = 'decided' and d.chosen_option = 'in_scope') as in_scope,
                     exists (select 1 from outgoing o where o.change_request_id = c.id and o.outcome = 'signed') as signed,
                     t.id as added_id, t.name as added_name, c.origin
              from change_request c
              left join record_link l on l.from_type = 'change_request' and l.from_id = c.id and l.relation = 'became' and l.to_type = 'plan_task'
              left join plan_task t on t.id = l.to_id
              where c.id = ${input.requestId} and c.project_id = ${input.projectId}`,
        )
      ).rows[0];
      if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return {
        offered: (row.origin === 'client' || row.signed) && f.projectManager,
        inScope: row.in_scope,
        signed: row.signed,
        added: row.added_id ? { id: row.added_id, name: row.added_name ?? '' } : null,
      };
    }),
  ),

  /**
   * What a client or vendor representative reads of the backlog: the items shared with their party, in
   * order, with their releases; estimates and the definition of done only for the client's product owner;
   * and the product owner's own requests with their state in words.
   */
  shared: orgProcedure.input(projectInput).query(({ ctx, input }) => {
    const readAt = Date.now();
    return ctx.run(async (tx) => {
      const f = await agileFacts(tx, input.projectId);
      requireSprints(f.works);
      if (!f.readingParty) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      const items = (
        await tx.execute<{
          id: string; place: number; kind: Exclude<ItemKind, 'epic'>; name: string; criteria: string[]; category: ColumnCategory; sprint_number: number | null;
          sprint_name: string | null; sprint_starts_on: string | null; sprint_ends_on: string | null; sprint_goal: string | null; release_number: number | null;
          release_name: string | null; answer: 'accepted' | 'returned' | null; answer_reason: string | null; owners: string[]; estimate: string | null;
        }>(sql`select id, place, kind, name, criteria, category, sprint_number, sprint_name, sprint_starts_on::text, sprint_ends_on::text, sprint_goal,
                      release_number, release_name, answer, answer_reason, owners, estimate
               from app.shared_backlog(${input.projectId}) order by place`)
      ).rows;
      const releases = (
        await tx.execute<{
          id: string; number: number; name: string | null; planned_on: string | null; delivered_on: string | null; milestone_due: string | null; items: number;
          items_done: number; points: string | null; points_done: string | null; unestimated: number | null;
        }>(sql`select id, number, name, planned_on::text, delivered_on::text, milestone_due::text, items, items_done, points, points_done, unestimated
               from app.shared_releases(${input.projectId})`)
      ).rows;
      const setup = (await tx.execute<{ definition_of_done: string[]; estimates: 'points' | 'items' }>(sql`select definition_of_done, estimates from app.shared_setup(${input.projectId})`)).rows[0] ?? null;
      const requests = f.productOwner
        ? (
            await tx.execute<{ id: string; number: number; request: string; received_on: string; state: 'looking' | 'in_scope' | 'added' | 'change'; answered_on: string | null }>(
              sql`select id, number, request, received_on::text, state, answered_on::text from app.my_requests(${input.projectId})`,
            )
          ).rows
        : [];
      const party = (await tx.execute<{ name: string }>(sql`select name from party where id = ${f.readingParty}`)).rows[0]?.name ?? '';
      const estimates = setup?.estimates ?? null;
      return {
        readAt,
        today: todayIn(f.timeZone, ctx.config.ALMODEER_TODAY),
        party,
        productOwner: f.productOwner,
        can: { order: f.productOwner, ask: f.productOwner && f.role === 'client_rep', accept: f.productOwner },
        estimates,
        definitionOfDone: setup?.definition_of_done ?? [],
        sentence: backlogSentence(items.map((i) => ({ category: i.category })), null),
        items: items.map((i) => ({
          id: i.id,
          kind: i.kind,
          name: i.name,
          criteria: i.criteria,
          status: i.category,
          sprint: i.sprint_number === null ? null : { number: i.sprint_number, name: i.sprint_name, startsOn: i.sprint_starts_on!, endsOn: i.sprint_ends_on!, goal: i.sprint_goal },
          release: i.release_number === null ? null : { number: i.release_number, name: i.release_name },
          answer: i.answer ? { outcome: i.answer, reason: i.answer_reason } : null,
          owners: i.owners,
          estimate: i.estimate === null ? null : Number(i.estimate),
        })),
        releases: releases.map((r) => {
          // Points only to the product owner, and only when every shared item in it has an estimate; otherwise items.
          const inPoints = estimates === 'points' && r.points !== null && r.unestimated === 0;
          return {
            id: r.id,
            number: r.number,
            name: r.name,
            plannedOn: r.planned_on,
            deliveredOn: r.delivered_on,
            due: r.milestone_due,
            unit: inPoints ? ('points' as const) : ('items' as const),
            done: inPoints ? Number(r.points_done) : r.items_done,
            scope: inPoints ? Number(r.points) : r.items,
            unestimated: r.unestimated ?? 0,
          };
        }),
        requests,
      };
    });
  }),

  /**
   * The client's product owner moves a shared item among the places the shared items hold, from the
   * row's menu (`move`) or by a drag to a place in its group (`to`); nothing not shared moves.
   */
  moveShared: orgProcedure.input(moveInput).mutation(async ({ ctx, input }) => {
    const moved = await ctx.run(async (tx) => {
      const f = await agileFacts(tx, input.projectId);
      requireSprints(f.works);
      forbidUnless(!!f.readingParty && f.productOwner);
      const shared = (
        await tx.execute<{ id: string; category: ColumnCategory }>(sql`select id, category from app.shared_backlog(${input.projectId}) order by place`)
      ).rows;
      const target = shared.find((s) => s.id === input.taskId);
      if (!target) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const group = shared.filter((s) => (s.category === 'done') === (target.category === 'done')).map((s) => s.id);
      const ids = input.move ? orderFor(group, input.taskId, input.move) : placeFor(group, input.taskId, input.to!);
      if (ids) await tx.execute(sql`select app.order_shared(${input.projectId}, ${sql.param(ids)}::uuid[])`);
      return ids !== null;
    });
    return { moved, at: Date.now() };
  }),

  /**
   * The client's product owner asks for something new: a client request in the change log, with its
   * decision open at once and the date the contract gives to answer it, so it meets the scope guard as
   * any client request does. The options are worded in the asker's language, as a manager's recorded
   * request words them in theirs.
   */
  ask: orgProcedure.input(projectInput.extend({ text: z.string().trim().min(1).max(4000), language: z.enum(['en', 'ar']) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const f = await agileFacts(tx, input.projectId);
      requireSprints(f.works);
      return askRequest(tx, { deputy: ctx.ai().available }, { projectId: input.projectId, request: input.text, today: todayIn(f.timeZone, ctx.config.ALMODEER_TODAY), language: input.language });
    }),
  ),
});

