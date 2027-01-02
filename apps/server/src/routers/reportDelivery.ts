/**
 * Delivering an approved report (docs/reports-and-sponsor.md sections 12.5, 12.7 and 12.8): export,
 * the external live link, and "Mark as sent" with who it went to and who reads it in the app. A
 * report's page mounts the sheets these serve.
 *
 * - Whoever it was given to takes its PDF, the one that its link gives.
 * - The managers export, and read the live links made and how often each was opened.
 * - Only the project manager makes and revokes a live link and marks a report sent.
 * - Each needs the latest approval to match the report exactly, as for every outgoing document
 *   (docs/living-plans.md section 7): nothing reaches a client or sponsor without the project
 *   manager's approval.
 * - A role may be ticked to read the report in the app only when it may read everything the report
 *   holds: the sheet greys out the refused ticks with app.report_share_refusals' reasons, and
 *   app.mark_outgoing_sent refuses the same ticks when called directly.
 */
import { randomBytes } from 'node:crypto';
import { dayOnCalendar, exportLanguages, givenTo, isIsoDate, LIVE_LINK_DAYS, REPORT_FORMATS, REPORT_LANGUAGES, SHARE_ROLES, templateFits, type ProjectRole, type RoleRefusal } from '@almodeer/domain';
import { sql } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { requireManager, requireProjectManager } from '../access';
import { signReportLink } from '../exports/links';
import { todayOf } from '../living/load';
import { approvalDay } from '../living/outgoing';
import { todayIn } from '../plan/snapshot';
import { orgProcedure, router } from '../trpc';
import { givenReport, signGivenReport } from '../delivery/routes';
import { answerDays } from '../reports/jobs';
import { goOnFrom } from '../reports/now';
import { mustReadReport, OPEN_WORK, ROLE_HERE, readTemplates, reportApproved, reportTitles, requireReportApproved, templateServesAudience } from '../delivery/load';

const bad = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });
const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');
const idInput = z.object({ id: z.uuid() });

/** Who a report went to, as picked on the sheet: a person of the project, or a group in the stakeholder register. */
const recipientInput = z.union([z.strictObject({ personId: z.uuid() }), z.strictObject({ stakeholderId: z.uuid() })]);

export const reportDeliveryRouter = router({
  /**
   * What the export sheet offers: the report's languages, and the organisation's active templates
   * that have something to fill for its audience, each with its type and language, so the sheet
   * offers those that fit the format and language chosen. The template the report was prepared with
   * comes first.
   */
  exportOptions: orgProcedure.input(idInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustReadReport(tx, input.id);
      await requireManager(tx, row.project_id);
      const templates = (await readTemplates(tx, { active: true })).filter((t) => templateServesAudience(t.fields, row.audience));
      return {
        title: row.title,
        titles: reportTitles(row),
        audience: row.audience,
        approved: reportApproved(row),
        languages: exportLanguages(row.language),
        templates: templates.map((t) => ({ id: t.id, name: t.name, type: t.file_type, language: t.language })),
        preparedWith: templates.some((t) => t.id === row.template_id) ? row.template_id : null,
      };
    }),
  ),

  /**
   * A five-minute download link for the approved report, in one format and language, in Almodeer's
   * layout or an organisation template. A mutation: signing a link grants access, so it is never a
   * cacheable read.
   */
  exportLink: orgProcedure
    .input(idInput.extend({ format: z.enum(REPORT_FORMATS), language: z.enum(REPORT_LANGUAGES), template: z.uuid().nullable() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const row = await mustReadReport(tx, input.id);
        await requireManager(tx, row.project_id);
        requireReportApproved(row);
        if (!exportLanguages(row.language).includes(input.language)) throw bad('invalid');
        if (input.template) {
          const template = (await readTemplates(tx, { id: input.template, active: true }))[0];
          if (!template) throw bad('templateRetired');
          if (!templateFits({ type: template.file_type, language: template.language }, input) || !templateServesAudience(template.fields, row.audience)) throw bad('invalid');
        }
        return {
          url: signReportLink(ctx.config.FILE_SIGNING_SECRET, { id: row.id, format: input.format, language: input.language, template: input.template, userId: ctx.userId, orgId: ctx.orgId }),
        };
      }),
    ),

  /** A five-minute link to the PDF of a report that was given to the reader, in one of its languages. */
  givenLink: orgProcedure.input(idInput.extend({ projectId: z.uuid(), language: z.enum(['en', 'ar']) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      if (!(await givenReport(tx, input.projectId, input.id, input.language))) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return { url: signGivenReport(ctx.config, input, { userId: ctx.userId, orgId: ctx.orgId }) };
    }),
  ),

  /**
   * The live links made for the report, newest first, each with who made it, its days on the
   * project's calendar and how often it was opened: the report's history shows each (section 12.8).
   * The managers read them; only the project manager makes and revokes them.
   */
  links: orgProcedure.input(idInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustReadReport(tx, input.id);
      await requireManager(tx, row.project_id);
      const today = await todayOf(tx, row.project_id, ctx.config.ALMODEER_TODAY);
      const realToday = todayIn(row.time_zone);
      const on = (day: string | null) => (day ? dayOnCalendar(day, realToday, today) : null);
      const links = (
        await tx.execute<{
          id: string;
          made_by: string | null;
          made_on: string;
          expires_on: string;
          revoked_on: string | null;
          last_opened_on: string | null;
          open_count: number;
          expired: boolean;
          theirs: boolean;
        }>(
          sql`select l.id, u.name as made_by, (l.created_at at time zone ${row.time_zone})::date::text as made_on,
                     (l.expires_at at time zone ${row.time_zone})::date::text as expires_on,
                     (l.revoked_at at time zone ${row.time_zone})::date::text as revoked_on,
                     (l.last_opened_at at time zone ${row.time_zone})::date::text as last_opened_on,
                     l.open_count, l.expires_at <= now() as expired,
                     coalesce(l.audience = r.audience and l.to_party_id is not distinct from o.to_party_id, false) as theirs
              from report_link l join outgoing o on o.id = l.report_id join report r on r.outgoing_id = o.id left join app_user u on u.id = l.created_by
              where l.report_id = ${row.id} order by l.created_at desc, l.id desc`,
        )
      ).rows;
      // While the report is open again its links show what was approved before.
      const meanwhile = (
        await tx.execute<{ on: string }>(
          sql`select (a.approved_at at time zone ${row.time_zone})::date::text as "on" from report_reopened b join outgoing_approval a on a.id = b.approval_id where b.report_id = ${row.id}`,
        )
      ).rows[0];
      const showing = meanwhile ? on(meanwhile.on) : reportApproved(row) ? approvalDay(row, today) : null;
      return {
        canManage: (await tx.execute<{ ok: boolean }>(sql`select app.is_project_manager(${row.project_id}) as ok`)).rows[0]?.ok ?? false,
        status: row.status,
        approved: reportApproved(row),
        /** Whom its links were made for, where it is for a company. */
        party: row.to_party_name,
        /** The day of the version that its links show now; null while they show none. */
        showing,
        links: links.map((l) => ({
          id: l.id,
          madeBy: l.made_by ?? '',
          madeOn: on(l.made_on)!,
          expiresOn: on(l.expires_on)!,
          revokedOn: on(l.revoked_on),
          // A link shows whatever was approved last, for the company and the audience it was made for (section 12.8).
          state: l.revoked_on ? ('revoked' as const) : l.expired ? ('expired' as const) : l.theirs && showing !== null ? ('live' as const) : ('older' as const),
          opens: l.open_count,
          lastOpenedOn: on(l.last_opened_on),
        })),
      };
    }),
  ),

  /**
   * The project manager makes a live link for the approved or sent report, for 1 to 90 days. The
   * server draws the token; the database keeps only its SHA-256. The link is returned this once.
   */
  makeLink: orgProcedure.input(idInput.extend({ days: z.number().int().min(LIVE_LINK_DAYS.min).max(LIVE_LINK_DAYS.max).default(LIVE_LINK_DAYS.standard) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustReadReport(tx, input.id);
      await requireProjectManager(tx, row.project_id);
      requireReportApproved(row);
      const token = randomBytes(32).toString('base64url');
      const made = (await tx.execute<{ link_id: string }>(sql`select link_id from app.make_report_link(${row.id}, ${token}, ${input.days})`)).rows[0]!;
      return { linkId: made.link_id, url: `${ctx.config.APP_ORIGIN}/r/${token}` };
    }),
  ),

  /** The project manager revokes a link: it no longer opens. */
  revokeLink: orgProcedure.input(z.object({ linkId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await tx.execute(sql`select app.revoke_report_link(${input.linkId})`);
      return { ok: true as const };
    }),
  ),

  /**
   * What "Mark as sent" offers: each role that may be ticked to read the report in the app, with the
   * database's reasons for those it refuses; the people of the project and the groups of the
   * stakeholder register it may have gone to, the party addressed first; who at that party reads it here
   * once it is given (app.guest_party), those who only observe too; and the days the form is bounded by.
   */
  sendOptions: orgProcedure.input(idInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustReadReport(tx, input.id);
      await requireManager(tx, row.project_id);
      const today = await todayOf(tx, row.project_id, ctx.config.ALMODEER_TODAY);
      const refusals = (await tx.execute<RoleRefusal & Record<string, unknown>>(sql`select role::text as role, reason from app.report_share_refusals(${row.id})`)).rows;
      const people = (
        await tx.execute<{ id: string; name: string; party_id: string; party: string; open: number; role: ProjectRole | null }>(
          sql`select pe.id, pe.name, pa.id as party_id, pa.name as party, ${OPEN_WORK} as open, ${ROLE_HERE} as role
              from person pe join party pa on pa.id = pe.party_id
              where pe.project_id = ${row.project_id}
              order by pa.id = ${row.to_party_id} desc nulls last, pa.kind = 'internal' desc, pa.name, pe.name`,
        )
      ).rows;
      const groups = (
        await tx.execute<{ id: string; name: string; party_id: string; party: string }>(
          sql`select s.id, s.group_name as name, pa.id as party_id, pa.name as party
              from stakeholder s join party pa on pa.id = s.party_id
              where s.project_id = ${row.project_id} and s.state = 'confirmed' and s.person_id is null and s.group_name is not null
              order by pa.id = ${row.to_party_id} desc nulls last, pa.name, s.group_name`,
        )
      ).rows;
      const readers = row.to_party_id
        ? (
            await tx.execute<{ name: string; observes: boolean }>(
              sql`select u.name, pm.role = 'observer' as observes
                  from project_member pm
                  join membership ms on ms.org_id = pm.org_id and ms.user_id = pm.user_id
                  join app_user u on u.id = pm.user_id
                  where pm.project_id = ${row.project_id} and pm.party_id = ${row.to_party_id} and pm.access_ended_at is null
                    and (ms.role = 'guest' or pm.role in ('client_rep', 'vendor_rep'))
                  order by observes, u.name`,
            )
          ).rows
        : [];
      // Everybody of the client's it is for, or whoever is the sponsor here. The team's is for nobody by name.
      const near = people.filter((p) => (row.audience === 'client' ? p.party_id === row.to_party_id : row.audience === 'sponsor' && p.role === 'sponsor'));
      const first = givenTo(near.map((p) => ({ id: p.id, open: p.open, represents: p.role === (row.audience === 'client' ? 'client_rep' : 'sponsor') })));
      return {
        title: row.title,
        titles: reportTitles(row),
        audience: row.audience,
        party: row.to_party_name,
        readers,
        status: row.status,
        approved: reportApproved(row),
        version: row.version,
        today,
        approvedOn: approvalDay(row, today),
        refusals,
        /** Whom it is proposed as given to, by the key of their line; nobody where the project's records don't say. */
        proposed: first ? `person:${first}` : null,
        /** `near` is one it is written for. */
        recipients: [
          ...people.map((p) => ({ key: `person:${p.id}`, pick: { personId: p.id }, name: p.name, party: p.party, partyId: p.party_id, near: near.includes(p) })),
          ...groups.map((g) => ({ key: `stakeholder:${g.id}`, pick: { stakeholderId: g.id }, name: g.name, party: g.party, partyId: g.party_id, near: row.audience === 'client' && g.party_id === row.to_party_id })),
        ],
      };
    }),
  ),

  /**
   * The project manager sent the approved report from their own mail: the day, who it went to,
   * frozen as names and parties, and who reads it in the app. A tick the report's contents forbid is
   * refused by the database (shareRefused), as the sheet shows it. One made by hand answers the days
   * it covers that a rule had set for such a report.
   */
  markSent: orgProcedure
    .input(idInput.extend({ version: z.number().int(), sentOn: isoDate, share: z.array(z.enum(SHARE_ROLES)).max(3), recipients: z.array(recipientInput).min(1).max(50) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const row = await mustReadReport(tx, input.id);
        await requireProjectManager(tx, row.project_id);
        requireReportApproved(row);
        const today = await todayOf(tx, row.project_id, ctx.config.ALMODEER_TODAY);
        // Sent no later than today, and not before it was approved: nothing leaves before the project manager approves it.
        if (input.sentOn > today) throw bad('dateInFuture');
        const approved = approvalDay(row, today);
        if (approved !== null && input.sentOn < approved) throw bad('beforeApproval');
        const personIds = input.recipients.flatMap((r) => ('personId' in r ? [r.personId] : []));
        const stakeholderIds = input.recipients.flatMap((r) => ('stakeholderId' in r ? [r.stakeholderId] : []));
        const found = (
          await tx.execute<{ key: string; name: string; party: string; person_id: string | null; party_id: string }>(
            sql`select 'person:' || pe.id as key, pe.name, pa.name as party, pe.id as person_id, pa.id as party_id
                from person pe join party pa on pa.id = pe.party_id
                where pe.project_id = ${row.project_id} and pe.id = any(${sql.param(personIds)}::uuid[])
                union all
                select 'stakeholder:' || s.id, s.group_name, pa.name, null, pa.id
                from stakeholder s join party pa on pa.id = s.party_id
                where s.project_id = ${row.project_id} and s.state = 'confirmed' and s.group_name is not null and s.id = any(${sql.param(stakeholderIds)}::uuid[])`,
          )
        ).rows;
        const byKey = new Map(found.map((f) => [f.key, f]));
        const recipients = input.recipients.map((r) => byKey.get('personId' in r ? `person:${r.personId}` : `stakeholder:${r.stakeholderId}`));
        if (recipients.some((r) => !r) || new Set(recipients).size !== recipients.length) throw bad('invalid');
        const frozen = recipients.map((r) => ({ name: r!.name, party: r!.party, ...(r!.person_id ? { personId: r!.person_id } : {}), partyId: r!.party_id }));
        const version = (
          await tx.execute<{ v: number }>(
            sql`select app.mark_outgoing_sent(${row.id}, ${input.version}, ${input.sentOn}::date, ${sql.param([...new Set(input.share)])}::project_role[],
                                              null, null, ${JSON.stringify(frozen)}::jsonb) as v`,
          )
        ).rows[0]!.v;
        await answerDays(tx, row, ctx.userId, ctx.config.ALMODEER_TODAY);
        await goOnFrom(tx, ctx.userId, ctx.config.ALMODEER_TODAY, ctx.ai(), row);
        return { version };
      }),
    ),
});
