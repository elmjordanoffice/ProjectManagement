/**
 * How the work runs (docs/delivery-and-agile.md sections 4.4 and 5): the approach a project's work
 * runs in, Deputy's suggestion or the passages code finds, and the settings of work in sprints. The
 * project manager chooses the approach and changes the settings; the managers and the team lead edit
 * the definition of done; those who read the plan read the rest. The database enforces each of these
 * (app.choose_approach, app.set_agile_setup, app.set_definition_of_done); these routes say so first.
 */
import { sql, type Tx } from '@almodeer/db';
import { FIXTURE_MODEL } from '@almodeer/ai';
import {
  APPROACH_CHOICES,
  APPROACH_STORED,
  CONVERSIONS,
  approachOf,
  approachPassages,
  BUILT_IN_TEMPLATES,
  TEMPLATE_SETTINGS,
  type DeliveryApproach,
  type DocumentKind,
  type PartyKind,
  type ProjectRole,
} from '@almodeer/domain';
import { doneLineText } from '@almodeer/i18n';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { requireProjectManager } from '../access';
import { clockIn, dayOrNone } from '../plan/clock';
import type { ApproachProposal } from '../approach/suggest';
import { deputyAtWork } from '../living/actions';
import { convert, conversionsOf, workOut } from '../approach/convert';
import { orgProcedure, router } from '../trpc';

const projectInput = z.object({ projectId: z.uuid() });

/** A passage a chip opens, as the reading's quotes are shown: its clause and text, and the quote's place in it when a sentence cites it. */
export interface PassageView {
  passageId: string;
  documentId: string;
  documentTitle: string;
  documentKind: DocumentKind;
  language: 'en' | 'ar';
  clauseRef: string | null;
  heading: string | null;
  page: number;
  passageText: string;
  quote: string;
  start: number;
  end: number;
}

async function passagesById(tx: Tx, ids: string[]): Promise<Map<string, PassageView>> {
  if (ids.length === 0) return new Map();
  const rows = (
    await tx.execute<{ id: string; document_id: string; title: string; kind: DocumentKind; language: 'en' | 'ar'; clause_ref: string | null; heading: string | null; page_start: number; text: string }>(
      sql`select p.id, p.document_id, d.title, d.kind, d.language, p.clause_ref, p.heading, p.page_start, p.text
          from passage p join source_document d on d.id = p.document_id where p.id = any(${sql.param(ids)}::uuid[])`,
    )
  ).rows;
  return new Map(
    rows.map((r) => [
      r.id,
      {
        passageId: r.id, documentId: r.document_id, documentTitle: r.title, documentKind: r.kind, language: r.language, clauseRef: r.clause_ref, heading: r.heading,
        page: r.page_start, passageText: r.text, quote: '', start: 0, end: 0,
      },
    ]),
  );
}

/** Whether work already runs in the project's approach, so choosing another is a conversion (section 3.3). */
async function workExists(tx: Tx, projectId: string): Promise<boolean> {
  const row = (
    await tx.execute<{ exists: boolean }>(
      sql`select exists (select 1 from sprint where project_id = ${projectId})
            or exists (select 1 from release where project_id = ${projectId})
            or exists (select 1 from plan_task where project_id = ${projectId} and (kind <> 'task' or backlog_rank is not null or in_sprints)) as exists`,
    )
  ).rows[0];
  return row?.exists ?? false;
}

/**
 * Deputy's latest suggestion for the project and its state, for either manager:
 * waiting, nothing kept, or kept with its sentences and the passages they quote.
 */
async function suggestionFor(tx: Tx, projectId: string) {
  const pending = await deputyAtWork(tx, 'suggest_approach', projectId);
  const action = (
    await tx.execute<{ id: string; status: 'succeeded' | 'failed'; error: string | null; kept: number; dropped: number; model: string | null; proposal: ApproachProposal | null; event: string | null }>(
      sql`select a.id, a.status, a.error, a.kept, a.dropped, a.model, a.proposal,
                 (select e.event::text from assistant_action_event e where e.action_id = a.id order by e.created_at desc limit 1) as event
          from assistant_action a where a.project_id = ${projectId} and a.task = 'suggest_approach'
          order by a.created_at desc, a.id desc limit 1`,
    )
  ).rows[0];
  if (!action) return { pending, latest: null };
  const handWritten = action.model === FIXTURE_MODEL;
  if (action.status !== 'succeeded' || !action.proposal) {
    return { pending, latest: { state: action.error === 'nothing_left' ? ('nothing_kept' as const) : ('stopped' as const), kept: 0, dropped: action.dropped, handWritten, outcome: action.event } };
  }
  const p = action.proposal;
  const passages = await passagesById(tx, [...new Set(p.sentences.flatMap((s) => s.quotes.map((q) => q.passageId)))]);
  const sentences = p.sentences.map((s) => ({
    text: s.text,
    texts: s.texts ?? null,
    quotes: s.quotes.flatMap((q) => {
      const passage = passages.get(q.passageId);
      return passage ? [{ ...passage, quote: passage.passageText.slice(q.start, q.end), start: q.start, end: q.end }] : [];
    }),
  }));
  const choice = APPROACH_CHOICES.find((c) => APPROACH_STORED[c].approach === p.approach)!;
  return { pending, latest: { state: 'suggested' as const, choice, sentences, kept: p.kept, dropped: p.dropped, handWritten, outcome: action.event } };
}

/** The passages of the project's contract and annexes that use the words bearing on how the work runs, found by code (section 4.4). */
async function wordPassages(tx: Tx, projectId: string) {
  const rows = (
    await tx.execute<{ id: string; clause_ref: string | null; text: string }>(
      sql`select p.id, p.clause_ref, p.text from passage p join source_document d on d.id = p.document_id
          where d.project_id = ${projectId} and d.kind in ('contract', 'annex') and d.status = 'parsed'
          order by array_position(array['contract','annex']::document_kind[], d.kind), d.created_at, p.ordinal`,
    )
  ).rows;
  const found = approachPassages(rows.map((r) => ({ id: r.id, clause: r.clause_ref, text: r.text })));
  const passages = await passagesById(tx, found.map((f) => f.passage.id));
  return found.flatMap((f) => {
    const passage = passages.get(f.passage.id);
    return passage ? [{ ...passage, words: f.words }] : [];
  });
}

/** The people who may be the product owner and the team lead, as section 5.4 sets, of those who sign in to the project; the database checks each again. */
async function candidates(tx: Tx, projectId: string) {
  const rows = (
    await tx.execute<{ id: string; name: string; party_kind: PartyKind; role: ProjectRole | null }>(
      sql`select pe.id, pe.name, pa.kind as party_kind,
                 (select pm.role from project_member pm where pm.project_id = pe.project_id and pm.user_id = pe.user_id) as role
          from person pe join party pa on pa.id = pe.party_id
          where pe.project_id = ${projectId} and app.has_account(pe.id) order by pe.name, pe.id`,
    )
  ).rows;
  const ours = (r: (typeof rows)[number]) => (r.party_kind === 'internal' || r.party_kind === 'sponsor') && (r.role === 'manager' || r.role === 'co_manager' || r.role === 'team');
  return {
    productOwner: rows.filter((r) => ours(r) || (r.party_kind === 'client' && r.role === 'client_rep')).map((r) => ({ id: r.id, name: r.name, client: r.party_kind === 'client' })),
    teamLead: rows.filter(ours).map((r) => ({ id: r.id, name: r.name })),
  };
}

const BUILT_IN = new Set<string>(BUILT_IN_TEMPLATES);

export const approachRouter = router({
  /**
   * How the work runs on the project, for those who read the plan: the approach as it reads now,
   * who chose it, its settings with their people, and, for the managers while it is not chosen,
   * Deputy's suggestion or the passages code finds.
   */
  get: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const p = (
        await tx.execute<{
          approach: DeliveryApproach; chosen_at: Date | null; chosen_by: string | null; created_from: string | null; created_at: Date; created: boolean; version: number;
          sees: boolean; manages: boolean; is_pm: boolean; runs: boolean; time_zone: string; archived: boolean; converted_on: string | null; converted_by: string | null;
        }>(sql`select p.approach, p.time_zone, p.archived_on is not null as archived,
                      (select c.on_day::text from approach_change c where c.project_id = p.id order by c.converted_at desc, c.id desc limit 1) as converted_on,
                      (select u.name from approach_change c join app_user u on u.id = c.converted_by where c.project_id = p.id order by c.converted_at desc, c.id desc limit 1) as converted_by, p.approach_chosen_at as chosen_at, (select u.name from app_user u where u.id = p.approach_chosen_by) as chosen_by,
                      p.created_from, p.created_at, p.created_by is not null as created, p.version, app.sees_plan(p.id) as sees, app.manages_project(p.id) as manages,
                      app.is_project_manager(p.id) as is_pm, app.runs_sprints(p.id) as runs
               from project p where p.id = ${input.projectId}`)
      ).rows[0];
      if (!p) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      if (!p.sees) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      const chosenAt = p.chosen_at ? new Date(p.chosen_at) : null;
      const setupRow = (
        await tx.execute<{
          cadence: 'sprints' | 'flow'; sprint_weeks: 1 | 2 | 3 | 4; estimates: 'points' | 'items'; client_part: 'our_side' | 'with_client'; product_owner_id: string | null;
          team_lead_id: string | null; definition_of_done: string[]; version: number; product_owner: string | null; team_lead: string | null;
        }>(sql`select s.cadence, s.sprint_weeks, s.estimates, s.client_part, s.product_owner_id, s.team_lead_id, s.definition_of_done, s.version,
                      (select pe.name from person pe where pe.id = s.product_owner_id) as product_owner,
                      (select pe.name from person pe where pe.id = s.team_lead_id) as team_lead
               from agile_setup s where s.project_id = ${input.projectId}`)
      ).rows[0];
      const { choice, chosen } = approachOf({ approach: p.approach, chosenAt: chosenAt ? chosenAt.toISOString() : null, cadence: setupRow?.cadence ?? null });
      // A template's settings read "From the template" until someone changes them: the project chose its approach when it was made, and the settings are as made.
      const fromTemplate = !!setupRow && setupRow.version === 1 && !!p.created_from && p.created_from !== 'blank' && chosenAt?.getTime() === new Date(p.created_at).getTime();
      const setup = setupRow
        ? {
            cadence: setupRow.cadence,
            sprintWeeks: setupRow.sprint_weeks,
            estimates: setupRow.estimates,
            clientPart: setupRow.client_part,
            productOwner: setupRow.product_owner_id ? { id: setupRow.product_owner_id, name: setupRow.product_owner ?? '' } : null,
            teamLead: setupRow.team_lead_id ? { id: setupRow.team_lead_id, name: setupRow.team_lead ?? '' } : null,
            definitionOfDone: setupRow.definition_of_done,
            version: setupRow.version,
            fromTemplate,
          }
        : null;
      // A project made through the New project page with the choice left for later asks for it; one made
      // before the approach had any effect reads as Step by step and asks nothing (decision E42).
      const asks = !chosen && p.created;
      // An archived project is only read, whoever reads it.
      const [isPm, runs] = [p.is_pm && !p.archived, p.runs && !p.archived];
      const choosing = p.manages && asks && !p.archived;
      const suggestion = choosing ? await suggestionFor(tx, input.projectId) : null;
      const kept = suggestion?.latest?.state === 'suggested';
      return {
        choice,
        chosen,
        asks,
        chosenOn: dayOrNone(clockIn(p.time_zone, ctx.config.ALMODEER_TODAY), chosenAt),
        chosenBy: p.chosen_by,
        // When a conversion made the work run as it does: the conversion's own day, not the moment it was recorded.
        converted: p.converted_on ? { on: p.converted_on, by: p.converted_by ?? '' } : null,
        projectVersion: p.version,
        setup,
        deputy: ctx.ai().available,
        suggestion,
        // With no suggestion kept, code lists the passages that bear on how the work runs, and suggests nothing.
        passages: choosing && !kept ? await wordPassages(tx, input.projectId) : [],
        candidates: isPm && setup ? await candidates(tx, input.projectId) : null,
        /**
         * The ways the project converts to from how it runs now, for the project manager (section 15): while
         * no approach is chosen the project reads as Step by step, and Convert shows what would move (section 4.4).
         */
        conversions: isPm ? CONVERSIONS[choice] : [],
        /** The conversions made, newest first, for the managers. */
        history: p.manages ? await conversionsOf(tx, input.projectId) : [],
        can: {
          choose: isPm,
          // Once work runs in one approach, moving it to another is a conversion (section 15).
          change: isPm && !(chosen && (await workExists(tx, input.projectId))),
          convert: isPm,
          setup: isPm && !!setup,
          definitionOfDone: runs && !!setup,
        },
      };
    }),
  ),

  /**
   * The project manager chooses how the work runs. When the work comes to run in sprints, the
   * definition of done starts as the built-in template of that way sets it, in the language of the
   * person choosing: a way chosen later brings what it would have brought at the start. A project made
   * from the organisation's own template has that template's. Records whether the choice matched
   * Deputy's suggestion.
   */
  choose: orgProcedure
    .input(projectInput.extend({ choice: z.enum(APPROACH_CHOICES), version: z.number().int(), language: z.enum(['en', 'ar']) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireProjectManager(tx, input.projectId);
        const from = (await tx.execute<{ created_from: string | null }>(sql`select created_from from project where id = ${input.projectId}`)).rows[0]?.created_from ?? null;
        const stored = APPROACH_STORED[input.choice];
        const template = !from || BUILT_IN.has(from) ? TEMPLATE_SETTINGS[input.choice] : null;
        const lines = stored.cadence && template ? template.definitionOfDone.map((l) => doneLineText(input.language, l)) : null;
        const version = (
          await tx.execute<{ version: number }>(
            sql`select app.choose_approach(${input.projectId}, ${stored.approach}::delivery_approach, ${stored.cadence}, ${input.version},
                                           ${lines ? JSON.stringify(lines) : null}::jsonb) as version`,
          )
        ).rows[0]!.version;
        return { version };
      }),
    ),

  /** The project manager sets the sprint length, estimates, the client's part, the product owner and the team lead. */
  setup: orgProcedure
    .input(
      projectInput.extend({
        version: z.number().int(),
        sprintWeeks: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
        estimates: z.enum(['points', 'items']),
        clientPart: z.enum(['our_side', 'with_client']),
        productOwnerId: z.uuid().nullable(),
        teamLeadId: z.uuid().nullable(),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireProjectManager(tx, input.projectId);
        const version = (
          await tx.execute<{ version: number }>(
            sql`select app.set_agile_setup(${input.projectId}, ${input.version}, ${input.sprintWeeks}::smallint, ${input.estimates}, ${input.clientPart},
                                           ${input.productOwnerId}::uuid, ${input.teamLeadId}::uuid) as version`,
          )
        ).rows[0]!.version;
        return { version };
      }),
    ),

  /**
   * The preview of a conversion (section 15), for the project manager: every row that changes, grouped by
   * the phase it sits in, the sprints laid out and ended, the milestones that stay and how many rows
   * change; converting to Mixed, the rows that may run in sprints. A mark of what it shows, which the
   * conversion is made against.
   */
  conversion: orgProcedure
    .input(projectInput.extend({ to: z.enum(APPROACH_CHOICES), phases: z.array(z.uuid()).max(200).optional(), sprintWeeks: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional() }))
    .query(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireProjectManager(tx, input.projectId);
        const w = await workOut(tx, input, ctx.userId, ctx.config.ALMODEER_TODAY);
        const number = (key: string | null) => (key === null ? null : (w.numbers[key] ?? null));
        return {
          from: w.from,
          to: input.to,
          today: w.today,
          projectVersion: w.projectVersion,
          mark: w.mark,
          candidates: w.candidates,
          groups: w.plan.groups.map((g) => ({
            phaseId: g.phaseId,
            name: g.name,
            changes: g.changes.map((c) => {
              const done = w.done.includes(c.id);
              return c.change === 'item' ? { ...c, done, sprint: number(c.sprint) } : c.change === 'to_sprint' ? { ...c, done, sprint: number(c.sprint)! } : { ...c, done };
            }),
          })),
          sprintsAdded: w.plan.sprintsAdded.map((s) => ({ number: w.numbers[s.key]!, startsOn: s.startsOn, endsOn: s.endsOn, phaseId: s.phaseId })).sort((a, b) => a.number - b.number),
          sprintsEnded: w.sprintsEnded,
          milestonesStay: w.plan.milestonesStay,
          unscheduled: w.plan.unscheduled,
          stayInBacklog: w.plan.stayInBacklog,
          rowsChanged: w.plan.rowsChanged,
          sprintWeeks: w.plan.decisions.sprintWeeks ?? null,
        };
      }),
    ),

  /** Converts the project as its preview showed it, in one change, with one confirmation: the project manager only. */
  convert: orgProcedure
    .input(
      projectInput.extend({
        to: z.enum(APPROACH_CHOICES),
        phases: z.array(z.uuid()).max(200).optional(),
        sprintWeeks: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
        version: z.number().int(),
        mark: z.string().regex(/^[0-9a-f]{64}$/),
        language: z.enum(['en', 'ar']),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireProjectManager(tx, input.projectId);
        return convert(tx, input, ctx.userId, ctx.config.ALMODEER_TODAY);
      }),
    ),

  /** The managers and the team lead write the definition of done: up to 12 lines of up to 200 characters. */
  definitionOfDone: orgProcedure
    .input(projectInput.extend({ version: z.number().int(), lines: z.array(z.string().trim().min(1).max(200)).max(12) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const runs = (await tx.execute<{ ok: boolean }>(sql`select app.runs_sprints(${input.projectId}) as ok`)).rows[0]?.ok;
        if (!runs) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
        const version = (
          await tx.execute<{ version: number }>(sql`select app.set_definition_of_done(${input.projectId}, ${input.version}, ${JSON.stringify(input.lines)}::jsonb) as version`)
        ).rows[0]!.version;
        return { version };
      }),
    ),
});
