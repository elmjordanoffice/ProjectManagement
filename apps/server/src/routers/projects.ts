import { sql } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import type { DeliveryApproach, DocumentKind, PartyKind, ProjectRole, Stage } from '@almodeer/domain';
import type { RefusalReason } from '@almodeer/documents';

export type DocumentStatus = 'uploaded' | 'parsing' | 'parsed' | 'refused' | 'failed';
import { orgProcedure, router } from '../trpc';
import { signFileLink } from '../files';
import { todayIn } from '../plan/snapshot';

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
}

export const projectsRouter = router({
  list: orgProcedure.query(({ ctx }) =>
    ctx.run(async (tx) => {
      const rows = await tx.execute<{
        id: string; name: string; code: string; phase: Stage; approach: DeliveryApproach;
        starts_on: string | null; finishes_on: string | null; currency: string; my_role: ProjectRole | null; client_name: string | null;
      }>(sql`select p.id, p.name, p.code, p.phase, p.approach, p.starts_on::text, p.finishes_on::text, p.currency,
                    app.project_role(p.id) as my_role,
                    (select pa.name from party pa where pa.project_id = p.id and pa.kind = 'client' order by pa.created_at limit 1) as client_name
             from project p order by p.created_at`);
      return rows.rows.map(
        (r): ProjectSummary => ({
          id: r.id, name: r.name, code: r.code, phase: r.phase, approach: r.approach, startsOn: r.starts_on,
          finishesOn: r.finishes_on, currency: r.currency, myRole: r.my_role, clientName: r.client_name,
        }),
      );
    }),
  ),

  get: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const r = (
        await tx.execute<{
          id: string; name: string; code: string; phase: Stage; approach: DeliveryApproach; starts_on: string | null;
          finishes_on: string | null; currency: string; time_zone: string; my_role: ProjectRole | null; runs: boolean; manages: boolean; client_name: string | null;
          documents: number; people: number;
        }>(sql`select p.id, p.name, p.code, p.phase, p.approach, p.starts_on::text, p.finishes_on::text, p.currency, p.time_zone,
                      app.project_role(p.id) as my_role, app.runs_project(p.id) as runs, app.manages_project(p.id) as manages,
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
        // The project's own date, in its time zone: the same day the plan judges progress against.
        today: todayIn(r.time_zone, ctx.config.ALMODEER_TODAY),
        can: { invite: r.runs, readContent: r.my_role !== null, manage: r.manages },
      };
    }),
  ),

  people: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const parties = (
        await tx.execute<{ id: string; name: string; kind: PartyKind }>(
          sql`select id, name, kind from party where project_id = ${input.projectId}
              order by array_position(array['internal','sponsor','client','vendor','partner']::party_kind[], kind), name`,
        )
      ).rows;
      const people = (
        await tx.execute<{
          id: string; party_id: string; name: string; role_title: string | null; email: string | null;
          user_id: string | null; project_role: ProjectRole | null;
        }>(sql`select pe.id, pe.party_id, pe.name, pe.role_title, pe.email, pe.user_id,
                      (select pm.role from project_member pm where pm.project_id = pe.project_id and pm.user_id = pe.user_id) as project_role
               from person pe where pe.project_id = ${input.projectId} order by pe.name`)
      ).rows;
      // Members who are not yet recorded as a person on a party (for example, someone invited directly).
      const members = (
        await tx.execute<{ user_id: string; name: string; email: string; role: ProjectRole; party_id: string }>(
          sql`select pm.user_id, u.name, u.email, pm.role, pm.party_id from project_member pm
              join app_user u on u.id = pm.user_id
              where pm.project_id = ${input.projectId} and pm.person_id is null order by u.name`,
        )
      ).rows;
      return {
        parties: parties.map((p) => ({
          ...p,
          people: [
            ...people
              .filter((pe) => pe.party_id === p.id)
              .map((pe) => ({
                id: pe.id, name: pe.name, roleTitle: pe.role_title, email: pe.email,
                hasAccount: pe.user_id !== null, projectRole: pe.project_role,
              })),
            ...members
              .filter((m) => m.party_id === p.id)
              .map((m) => ({ id: m.user_id, name: m.name, roleTitle: null, email: m.email, hasAccount: true, projectRole: m.role })),
          ],
        })),
      };
    }),
  ),

  documents: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const rows = await tx.execute<{
        id: string; kind: DocumentKind; title: string; language: 'en' | 'ar'; page_count: number | null;
        status: DocumentStatus; refusal_reason: RefusalReason | null; refusal_pages: number[]; file_name: string | null; file_size: number | null;
        has_file: boolean; created_at: Date; access: 'content' | 'metadata'; passages: number;
      }>(sql`select d.id, d.kind, d.title, d.language, d.page_count, d.status, d.refusal_reason, d.refusal_pages, d.file_name, d.file_size,
                    d.file_key is not null as has_file, d.created_at,
                    app.document_access(d.id) as access,
                    (select count(*)::int from passage p where p.document_id = d.id) as passages
             from source_document d where d.project_id = ${input.projectId}
             order by array_position(array['contract','annex','rfp','proposal']::document_kind[], d.kind) nulls last, d.created_at`);
      return rows.rows.map((r) => ({
        id: r.id, kind: r.kind, title: r.title, language: r.language, pageCount: r.page_count,
        status: r.status, refusalReason: r.refusal_reason, refusalPages: r.refusal_pages, fileName: r.file_name,
        fileSize: r.file_size === null ? null : Number(r.file_size), hasFile: r.has_file,
        createdAt: new Date(r.created_at), access: r.access, passageCount: r.passages,
      }));
    }),
  ),

  document: orgProcedure.input(z.object({ documentId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const doc = (
        await tx.execute<{
          id: string; project_id: string; kind: DocumentKind; title: string; language: 'en' | 'ar';
          page_count: number | null; access: 'content' | 'metadata'; status: DocumentStatus; refusal_reason: RefusalReason | null;
          refusal_pages: number[]; has_file: boolean;
        }>(sql`select id, project_id, kind, title, language, page_count, app.document_access(id) as access, status, refusal_reason,
                      refusal_pages, file_key is not null as has_file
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

  /** Finds passages by words they contain, for the command palette. Row-level security limits results to readable documents. */
  searchPassages: orgProcedure
    .input(z.object({ projectId: z.uuid(), query: z.string().trim().min(2).max(100) }))
    .query(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const pattern = `%${input.query.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
        const rows = await tx.execute<{ id: string; document_id: string; title: string; clause_ref: string | null; text: string }>(
          sql`select p.id, p.document_id, d.title, p.clause_ref, p.text from passage p
              join source_document d on d.id = p.document_id
              where d.project_id = ${input.projectId} and (p.text ilike ${pattern} or p.clause_ref ilike ${pattern})
              order by d.created_at, p.ordinal limit 12`,
        );
        return rows.rows.map((r) => ({ id: r.id, documentId: r.document_id, documentTitle: r.title, clauseRef: r.clause_ref, text: r.text }));
      }),
    ),
});
