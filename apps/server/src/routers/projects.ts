import { sql } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { approachOf, DELIVERY_APPROACHES, withOff, type DeliveredTo, type DeliveryApproach, type DeputyAuthority, type DocumentKind, type PartyKind, type ProjectRole, type Stage } from '@almodeer/domain';
import type { RefusalReason } from '@almodeer/documents';

export type DocumentStatus = 'uploaded' | 'parsing' | 'parsed' | 'refused' | 'failed' | 'stored';
import { orgProcedure, router } from '../trpc';
import { signFileLink } from '../files';
import { goLiveDayOff } from '../commitments/party';
import { dayOrNone, projectClock } from '../plan/clock';
import { todayIn } from '../plan/snapshot';
import { agreedFinishOf, agreeFinish } from '../projects/agreedFinish';
import { whereIs } from '../projects/whereIs';
import { inForce } from '../reading/shared';
import { keyDeliveredJson } from '../status/doneDays';

const projectInput = z.object({ projectId: z.uuid() });

export interface ProjectSummary {
  id: string;
  name: string;
  code: string;
  phase: Stage;
  approach: DeliveryApproach;
  startsOn: string | null;
  finishesOn: string | null;
  currency: string;
  myRole: ProjectRole | null;
  clientName: string | null;
  /** The project's day it was archived, or null while it is not (docs/knowledge-and-archive.md section 10). */
  archivedOn: string | null;
  /** Who archived it. */
  archivedBy: string | null;
  /** Its identity colour's place in the six, the same wherever it shows (docs/design-system.md section 3.5). */
  identity: number;
}

export const projectsRouter = router({
  list: orgProcedure.query(({ ctx }) =>
    ctx.run(async (tx) => {
      const rows = await tx.execute<{
        id: string; name: string; code: string; phase: Stage; approach: DeliveryApproach;
        starts_on: string | null; finishes_on: string | null; currency: string; my_role: ProjectRole | null; client_name: string | null; archived_on: string | null; archived_by: string | null;
        identity: number;
      }>(sql`select p.id, p.name, p.code, p.phase, p.approach, p.starts_on::text, p.finishes_on::text, p.currency, p.identity,
                    app.project_role(p.id) as my_role, p.archived_on::text as archived_on, (select u.name from app_user u where u.id = p.archived_by) as archived_by,
                    (select pa.name from party pa where pa.project_id = p.id and pa.kind = 'client' order by pa.created_at limit 1) as client_name
             from project p order by p.created_at`);
      return rows.rows.map(
        (r): ProjectSummary => ({
          id: r.id, name: r.name, code: r.code, phase: r.phase, approach: r.approach, startsOn: r.starts_on,
          finishesOn: r.finishes_on, currency: r.currency, myRole: r.my_role, clientName: r.client_name, archivedOn: r.archived_on, archivedBy: r.archived_by,
          identity: r.identity,
        }),
      );
    }),
  ),

  /** The project of the record an address names, or null where this person reads no such record. */
  whereIs: orgProcedure.input(z.object({ id: z.uuid() })).query(({ ctx, input }) => ctx.run(async (tx) => ({ projectId: await whereIs(tx, input.id) }))),

  get: orgProcedure.input(projectInput).query(async ({ ctx, input }) => {
    const project = await ctx.run(async (tx) => {
      const r = (
        await tx.execute<{
          id: string; name: string; code: string; phase: Stage; approach: DeliveryApproach; starts_on: string | null;
          finishes_on: string | null; currency: string; time_zone: string; my_role: ProjectRole | null; runs: boolean; manages: boolean; client_name: string | null;
          documents: number; people: number; deputy_authority: DeputyAuthority; version: number; is_pm: boolean;
          chosen_at: Date | null; phase_in_sprints: boolean; team_lead: boolean; product_owner: boolean; shared: boolean; cadence: 'sprints' | 'flow' | null;
          kept_sprints: boolean; archived_on: string | null; archived_by: string | null; key_date: { done: boolean; doneOn: string | null; deliveredOn?: string; deliveredTo?: DeliveredTo } | null;
        }>(sql`select p.id, p.name, p.code, p.phase, p.approach, p.starts_on::text, p.finishes_on::text, p.currency, p.time_zone,
                      p.archived_on::text as archived_on, (select u.name from app_user u where u.id = p.archived_by) as archived_by,
                      (select jsonb_build_object('done', k.done, 'doneOn', k.done_on) || ${keyDeliveredJson} from app.key_date_done(p.id) k) as key_date,
                      p.deputy_authority, p.version, p.approach_chosen_at as chosen_at, app.work_cadence(p.id) as cadence,
                      app.sees_plan(p.id) and exists (select 1 from sprint x where x.project_id = p.id) and app.work_cadence(p.id) is distinct from 'sprints' as kept_sprints,
                      exists (select 1 from plan_task t where t.project_id = p.id and t.parent_id is null and t.in_sprints) as phase_in_sprints,
                      exists (select 1 from agile_setup s join person pe on pe.id = s.team_lead_id where s.project_id = p.id and pe.user_id = app.user_id()) as team_lead,
                      app.is_product_owner(p.id) as product_owner,
                      case when app.project_role(p.id) in ('client_rep', 'vendor_rep') then exists (select 1 from app.shared_backlog(p.id)) else false end as shared,
                      app.project_role(p.id) as my_role, app.runs_project(p.id) as runs, app.manages_project(p.id) as manages,
                      app.is_project_manager(p.id) as is_pm,
                      (select pa.name from party pa where pa.project_id = p.id and pa.kind = 'client' order by pa.created_at limit 1) as client_name,
                      (select count(*)::int from source_document d where d.project_id = p.id) as documents,
                      (select count(*)::int from person pe where pe.project_id = p.id) as people
               from project p where p.id = ${input.projectId}`)
      ).rows[0];
      if (!r) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return {
        id: r.id, name: r.name, code: r.code, phase: r.phase, approach: r.approach, startsOn: r.starts_on,
        finishesOn: r.finishes_on, currency: r.currency, myRole: r.my_role, clientName: r.client_name,
        documentCount: r.documents, peopleCount: r.people,
        // Archived: read-only in every space, with the day and who archived it (docs/knowledge-and-archive.md section 10.2).
        archived: r.archived_on ? { on: r.archived_on, by: r.archived_by } : null,
        // What Deputy may do on this project (Project settings shows it; only 'suggest' is in use).
        deputyAuthority: r.deputy_authority,
        // Whether the milestone on the contract date is done, and the day, for a reader who gets no forecast (a client,
        // a vendor or the organisation's leaders), and while it is delivered and waits for its party, that day and whom it
        // waits for: null when it is not theirs to read, which is not "not done".
        keyDate: r.key_date,
        // The change of the contract's date both sides agreed to, which the date rests on now, with the contract's own date
        // beside it: for those who read its decision.
        agreedFinish: await agreedFinishOf(tx, input.projectId, r.finishes_on),
        // The project row's version, which a change to its details is made against.
        version: r.version,
        // The project's own date, in its time zone: the same day the plan judges progress against.
        today: todayIn(r.time_zone, ctx.config.ALMODEER_TODAY),
        // The project's details are the project manager's alone, until it is archived; the working days are the plan's (manage).
        can: { invite: r.runs, readContent: r.my_role !== null, manage: r.manages, editDetails: r.is_pm && !r.archived_on },
        // How the work runs as it reads now, and what decides the sub-pages it adds for this person
        // (docs/delivery-and-agile.md sections 3.3 and 3.4): until it is chosen the project reads as Step by step.
        approachChoice: approachOf({ approach: r.approach, chosenAt: r.chosen_at ? new Date(r.chosen_at).toISOString() : null, cadence: r.cadence }),
        // Sprints this project kept from when its work ran in sprints, read-only on Run → Tasks once it no longer does (section 15).
        keptSprints: r.kept_sprints,
        agile: { phaseInSprints: r.phase_in_sprints, teamLead: r.team_lead, productOwner: r.product_owner, sharedWithParty: r.shared === true },
      };
    });
    // The contract's own day where that is a day off, which its date is said with.
    return { ...project, ...withOff({ off: project.finishesOn ? await goLiveDayOff(ctx, project.id, project.finishesOn, project.myRole === null) : null }) };
  }),

  /**
   * Changes the project's name, client, start, contract date and approach, as one change made
   * against the row version the person saw. The project manager only: the database refuses anyone
   * else. Changing the start moves the plan, which starts on that day.
   */
  updateDetails: orgProcedure
    .input(
      projectInput.extend({
        version: z.number().int(),
        name: z.string().trim().min(1).max(160),
        client: z.string().trim().max(200).nullable(),
        startsOn: z.iso.date().nullable(),
        finishesOn: z.iso.date().nullable(),
        approach: z.enum(DELIVERY_APPROACHES),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const version = (
          await tx.execute<{ version: number }>(
            sql`select app.update_project_details(${input.projectId}, ${input.name}, ${input.client}, ${input.startsOn}::date, ${input.finishesOn}::date,
                                                  ${input.approach}::delivery_approach, ${input.version}) as version`,
          )
        ).rows[0]!.version;
        return { version };
      }),
    ),

  /**
   * Records a change of the contract's finish date that both sides agreed to: a decision with who agreed for the client and
   * what was agreed, after which the project and its key milestone work to the date agreed and the contract's own date is
   * kept beside it. The project manager only.
   */
  agreeFinish: orgProcedure
    .input(
      projectInput.extend({
        version: z.number().int(),
        finishesOn: z.iso.date(),
        agreedBy: z.union([z.strictObject({ personId: z.uuid() }), z.strictObject({ name: z.string().trim().min(1).max(200) })]),
        said: z.string().trim().min(1).max(2000),
        /** The signed change that it carries out, where it is recorded from one. */
        changeId: z.uuid().optional(),
        language: z.enum(['en', 'ar']),
      }),
    )
    .mutation(({ ctx, input }) => ctx.run((tx) => agreeFinish(tx, { orgId: ctx.orgId, userId: ctx.userId, pinned: ctx.config.ALMODEER_TODAY }, input))),

  /**
   * Saves the project's outline as one of the organisation's templates (docs/delivery-and-agile.md
   * section 4.3): a frozen copy holding no person, date, deadline, progress, note or entry. The
   * project's managers decide, because sharing its outline across the organisation is theirs to
   * decide; the database refuses anyone else, an owner or admin with no role on it included. Owners
   * and admins then read and retire it in Organisation → Templates.
   */
  saveAsTemplate: orgProcedure
    .input(projectInput.extend({ name: z.string().trim().min(1).max(80), line: z.string().trim().max(300).nullable() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const id = (await tx.execute<{ id: string }>(sql`select app.save_project_template(${input.projectId}, ${input.name}, ${input.line || null}) as id`)).rows[0]!.id;
        return { id };
      }),
    ),

  people: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const parties = (
        await tx.execute<{ id: string; name: string; kind: PartyKind; version: number }>(
          sql`select id, name, kind, version from party where project_id = ${input.projectId}
              order by array_position(array['internal','sponsor','client','vendor','partner']::party_kind[], kind), name`,
        )
      ).rows;
      const people = (
        await tx.execute<{
          id: string; party_id: string; name: string; role_title: string | null; email: string | null; version: number;
          has_account: boolean; on_project: boolean; project_role: ProjectRole | null; guest_on_ours: boolean;
        }>(sql`select pe.id, pe.party_id, pe.name, pe.role_title, pe.email, pe.version, a.has_account, pe.user_id is null or a.has_account as on_project,
                      (app.runs_project(pe.project_id) and pa.kind = 'internal' and exists (select 1 from membership g where g.org_id = pe.org_id and g.user_id = pe.user_id and g.role = 'guest')) as guest_on_ours,
                      (select pm.role from project_member pm where a.has_account and pm.project_id = pe.project_id and pm.user_id = pe.user_id) as project_role
               from person pe join party pa on pa.id = pe.party_id cross join lateral (select app.has_account(pe.id) as has_account) a where pe.project_id = ${input.projectId} order by pe.name`)
      ).rows;
      return {
        parties: parties.map((p) => ({
          ...p,
          people: people
            .filter((pe) => pe.party_id === p.id)
            .map((pe) => ({
              id: pe.id, name: pe.name, roleTitle: pe.role_title, email: pe.email, version: pe.version,
              // Whoever was removed can't answer here any more, and is still who their work belongs to.
              hasAccount: pe.has_account, onProject: pe.on_project, projectRole: pe.project_role,
              // A guest of the organisation on our own side, where none may be: told to whoever runs the project or the organisation, who can put it right (migration 0193).
              guestOnOurs: pe.guest_on_ours,
            })),
        })),
      };
    }),
  ),

  documents: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const rows = await tx.execute<{
        id: string; kind: DocumentKind; title: string; language: 'en' | 'ar'; page_count: number | null;
        // Sources only: a file of purpose archive, the one kind stored without being read, is listed on Files.
        status: Exclude<DocumentStatus, 'stored'>; refusal_reason: RefusalReason | null; refusal_pages: number[]; file_name: string | null; file_size: number | null;
        has_file: boolean; access: 'content' | 'metadata'; passages: number; shared_with: string[] | null;
        facts: number; facts_confirmed: number; read_at: Date | null;
      }>(sql`with
             -- The facts in force that each document is cited for, as the review lists them.
             -- Row security leaves out what the reader may not see, so the counts are of their own facts.
             cited as (
               select distinct p.document_id, ci.id, ci.review_status
               from contract_item ci
               join citation c on c.subject_type = 'contract_item' and c.subject_id = ci.id
               join passage p on p.id = c.passage_id
               where ci.project_id = ${input.projectId} and ci.review_status <> 'rejected' and ${inForce(input.projectId, sql`ci`)}
             )
             select d.id, d.kind, d.title, d.language, d.page_count, d.status, d.refusal_reason, d.refusal_pages, d.file_name, d.file_size,
                    d.file_key is not null as has_file,
                    app.document_access(d.id) as access,
                    case when app.manages_project(d.project_id) then d.shared_with_parties end as shared_with,
                    (select count(*)::int from passage p where p.document_id = d.id) as passages,
                    (select count(*)::int from cited where cited.document_id = d.id) as facts,
                    (select count(*)::int from cited where cited.document_id = d.id and cited.review_status in ('confirmed', 'corrected')) as facts_confirmed,
                    (select max(r.finished_at) from extraction_run r
                      where r.project_id = d.project_id and r.status = 'succeeded' and d.id = any(r.document_ids)) as read_at
             from source_document d where d.project_id = ${input.projectId} and d.purpose = 'source'
             order by array_position(array['contract','annex','rfp','proposal']::document_kind[], d.kind) nulls last, d.created_at`);
      if (rows.rows.length === 0) return [];
      const clock = await projectClock(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      return rows.rows.map((r) => ({
        id: r.id, kind: r.kind, title: r.title, language: r.language, pageCount: r.page_count,
        status: r.status, refusalReason: r.refusal_reason, refusalPages: r.refusal_pages, fileName: r.file_name,
        fileSize: r.file_size === null ? null : Number(r.file_size), hasFile: r.has_file,
        access: r.access, passageCount: r.passages,
        // For the compact rows of the Documents page (UX-65): the facts read from it, how many are confirmed, and when Deputy last read it.
        facts: { total: r.facts, confirmed: r.facts_confirmed },
        readOn: dayOrNone(clock, r.read_at),
        // Which parties outside the team may read it, for those who manage the project and decide it (a party's page lists them).
        sharedWithParties: r.shared_with,
      }));
    }),
  ),

  document: orgProcedure.input(z.object({ documentId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const doc = (
        await tx.execute<{
          id: string; project_id: string; kind: DocumentKind; title: string; language: 'en' | 'ar';
          page_count: number | null; access: 'content' | 'metadata'; status: DocumentStatus; refusal_reason: RefusalReason | null;
          refusal_pages: number[]; has_file: boolean; purpose: 'source' | 'archive'; content_type: string | null; file_name: string | null; version: number;
        }>(sql`select id, project_id, kind, title, language, page_count, app.document_access(id) as access, status, refusal_reason,
                      refusal_pages, file_key is not null as has_file, purpose, content_type, file_name, version
               from source_document where id = ${input.documentId}`)
      ).rows[0];
      if (!doc) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const passages = (
        await tx.execute<{ id: string; ordinal: number; page_start: number; clause_ref: string | null; heading: string | null; text: string }>(
          sql`select id, ordinal, page_start, clause_ref, heading, text from passage where document_id = ${input.documentId} order by ordinal`,
        )
      ).rows;
      return {
        id: doc.id, projectId: doc.project_id, kind: doc.kind, title: doc.title, language: doc.language,
        pageCount: doc.page_count, access: doc.access, status: doc.status, refusalReason: doc.refusal_reason,
        refusalPages: doc.refusal_pages, hasFile: doc.has_file,
        // A file kept in the archive opens as a file (docs/knowledge-and-archive.md section 7); a Word source's text is labelled text only.
        purpose: doc.purpose, word: (doc.file_name ?? '').toLowerCase().endsWith('.docx'), version: doc.version,
        passages: passages.map((p) => ({ id: p.id, ordinal: p.ordinal, page: p.page_start, clauseRef: p.clause_ref, heading: p.heading, text: p.text })),
      };
    }),
  ),

  /** A five-minute link to download the original file, for people who may read the document. */
  fileLink: orgProcedure.input(z.object({ documentId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const doc = (
        await tx.execute<{ access: string; has_file: boolean }>(
          sql`select app.document_access(id) as access, file_key is not null as has_file from source_document where id = ${input.documentId}`,
        )
      ).rows[0];
      if (!doc || doc.access !== 'content' || !doc.has_file) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return { path: signFileLink(ctx.config.FILE_SIGNING_SECRET, { documentId: input.documentId, userId: ctx.userId, orgId: ctx.orgId }) };
    }),
  ),
});
