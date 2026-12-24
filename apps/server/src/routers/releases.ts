/**
 * Releases tied to the contract's milestones (docs/delivery-and-agile.md section 8): each release with
 * the milestone it delivers, its planned date, its likely date from the last three sprints, and its
 * delivery, which is step 3a's delivery of that milestone, so the client accepts a release through
 * step 3a's acceptance (D11).
 *
 * Who may call each route (the database refuses anyone else as well, docs/architecture.md section 4.1):
 * - get, deliverSheet: those who read the plan (the managers, team members, the sponsor);
 * - create, update: the managers;
 * - deliver: the project manager.
 */
import { sql } from '@almodeer/db';
import { isIsoDate } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { agileFacts, backlogItems, forbidUnless, forecastsOf, loadAgile, releaseChartOf, releaseLeftOf, requireSprints } from '../agile/load';
import { presenter } from '../agile/present';
import { currentFacts, readRules, todayOf } from '../living/load';
import { reviewEnds } from './acceptance';
import { orgProcedure, router } from '../trpc';

const projectInput = z.object({ projectId: z.uuid() });
const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');
const releaseFields = { name: z.string().trim().max(80).nullable(), milestoneId: z.uuid().nullable(), plannedOn: isoDate.nullable() };

export const releasesRouter = router({
  /** A release's page: its forecast, its milestone, its items by epic, and what delivering it would record. */
  get: orgProcedure.input(projectInput.extend({ number: z.number().int().min(1) })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const release = data.releases.find((r) => r.number === input.number);
      if (!release) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const forecast = forecastsOf(data).find((f) => f.releaseId === release.id)!;
      const present = presenter(data, new Set());
      const items = backlogItems(data).filter((i) => i.releaseId === release.id).map(present);
      const epics = data.items.filter((i) => i.kind === 'epic');
      const byEpic = [
        ...epics.map((e) => ({ epic: { id: e.id, name: e.name } as { id: string; name: string } | null, items: items.filter((i) => i.epic?.id === e.id) })),
        { epic: null, items: items.filter((i) => !i.epic) },
      ].filter((g) => g.items.length > 0);
      return {
        today: data.today,
        estimates: data.setup.estimates,
        can: { edit: data.facts.manages, deliver: data.facts.projectManager },
        release: { id: release.id, number: release.number, name: release.name, milestone: release.milestone, plannedOn: release.plannedOn, deliveredOn: release.deliveredOn, version: release.version },
        forecast,
        /** Its progress and forecast as packages/charts draws it, the same as in an exported report. */
        chart: releaseChartOf(data, forecast),
        groups: byEpic,
        left: releaseLeftOf(data, release.id),
      };
    }),
  ),

  /** Adds a release, numbered after the last, for a milestone or none. */
  create: orgProcedure.input(projectInput.extend(releaseFields)).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const f = await agileFacts(tx, input.projectId);
      requireSprints(f.works);
      forbidUnless(f.manages);
      const row = (
        await tx.execute<{ id: string; number: number; version: number }>(
          sql`insert into release (id, org_id, project_id, name, milestone_id, planned_on, created_by)
              values (app.uuidv7(), app.org_id(), ${input.projectId}, ${input.name || null}, ${input.milestoneId}::uuid, ${input.plannedOn}::date, app.user_id())
              returning id, number, version`,
        )
      ).rows[0]!;
      return row;
    }),
  ),

  /** Changes a release's name, the milestone it delivers and its planned date. Once delivered, it stays with the milestone its delivery is recorded on. */
  update: orgProcedure.input(projectInput.extend({ releaseId: z.uuid(), version: z.number().int(), ...releaseFields })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const f = await agileFacts(tx, input.projectId);
      requireSprints(f.works);
      forbidUnless(f.manages);
      const held = (
        await tx.execute<{ moves: boolean }>(
          sql`select delivered_on is not null and milestone_id is distinct from ${input.milestoneId}::uuid as moves from release where id = ${input.releaseId} and project_id = ${input.projectId}`,
        )
      ).rows[0];
      if (held?.moves) throw new TRPCError({ code: 'BAD_REQUEST', message: 'alreadyDelivered' });
      const rows = (
        await tx.execute<{ version: number }>(
          sql`update release set name = ${input.name || null}, milestone_id = ${input.milestoneId}::uuid, planned_on = ${input.plannedOn}::date, updated_at = now()
              where id = ${input.releaseId} and project_id = ${input.projectId} and version = ${input.version} returning version`,
        )
      ).rows;
      if (!rows[0]) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
      return { version: rows[0].version };
    }),
  ),

  /**
   * The delivery sheet (section 8.3): how many of the release's items are not finished and how many
   * wait for the product owner, which can be delivered anyway, and the contract's delivery rules that start the review window.
   */
  deliverSheet: orgProcedure.input(projectInput.extend({ releaseId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const release = data.releases.find((r) => r.id === input.releaseId);
      if (!release) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const rules = data.facts.manages
        ? (await readRules(tx, input.projectId)).filter((r) => r.status === 'active' && r.mode === 'on_event' && r.event_kind === 'delivery' && r.offset_unit !== 'hours')
        : [];
      return {
        today: data.today,
        left: releaseLeftOf(data, release.id),
        owedToParty: release.milestone?.owedToParty ?? null,
        rules: rules.map((r) => ({ id: r.id, label: r.label })),
      };
    }),
  ),

  /**
   * Marks a release delivered, on a day that has come. When it delivers a milestone owed to a party, this
   * records step 3a's delivery of that milestone in the same change, with the review's end worked out from
   * the contract's rule; the client then accepts it as any milestone.
   */
  deliver: orgProcedure
    .input(projectInput.extend({ releaseId: z.uuid(), version: z.number().int(), deliveredOn: isoDate, reviewRuleId: z.uuid().nullable() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const f = await agileFacts(tx, input.projectId);
        requireSprints(f.works);
        forbidUnless(f.projectManager);
        if (input.deliveredOn > (await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY))) throw new TRPCError({ code: 'BAD_REQUEST', message: 'dateInFuture' });
        const due = await reviewEnds(tx, input.projectId, input.deliveredOn, input.reviewRuleId, await currentFacts(tx, input.projectId));
        const row = (
          await tx.execute<{ release_version: number; acceptance_id: string | null }>(
            sql`select release_version, acceptance_id from app.mark_release_delivered(${input.releaseId}, ${input.version}, ${input.deliveredOn}::date, ${input.reviewRuleId}::uuid, ${due}::date)`,
          )
        ).rows[0]!;
        return { version: row.release_version, acceptanceId: row.acceptance_id, reviewDue: due };
      }),
    ),
});

