/**
 * The live link page, /r/[token] (docs/reports-and-sponsor.md section 12.8): anyone holding a live
 * link reads the approved, frozen report it was made for, and nothing else in the project. No session
 * is needed: app.report_by_link checks the token against its stored hash, serves the report only
 * while the link has not expired or been revoked and the report still matches the approval the link
 * was made for, counts the open and audits it with ids only. An expired, revoked or unknown token
 * gives the organisation's name at most, for "Ask {organisation} for a new one". The page asks for its
 * PDF when somebody wants it (delivery/routes.ts), which is no opening.
 *
 * Opening counts, so it is a mutation, asked once by the page: a read a browser could repeat or keep
 * would count opens nobody made. The token is never logged.
 */
import { dayOnCalendar, FrozenReportContent, type ReportKind, type ReportLanguage } from '@almodeer/domain';
import { sql } from '@almodeer/db';
import { z } from 'zod';
import type { ReportAudience } from '../exports/reportFields';
import { reportDocument } from '../delivery/document';
import { frozenLogo } from '../delivery/load';
import { linkedReport, signReportFile } from '../delivery/routes';
import { todayIn } from '../plan/snapshot';
import { publicProcedure, router } from '../trpc';

type LinkRow = {
  available: boolean;
  org_name: string | null;
  project_name: string | null;
  party_name: string | null;
  title: string | null;
  report_kind: ReportKind | null;
  audience: ReportAudience | null;
  language: ReportLanguage | null;
  period_from: string | null;
  period_to: string | null;
  content: unknown;
  approved_by_name: string | null;
  /** The day of its latest approval in UTC: a link holder's page knows no project, and so no project's time zone. */
  approved_on: string | null;
};

export const liveLinkRouter = router({
  open: publicProcedure.input(z.object({ token: z.string().max(100) })).mutation(async ({ ctx, input }) => {
    const unavailable = (organisation: string | null) => ({ available: false as const, organisation });
    if (!/^[A-Za-z0-9_-]{43}$/.test(input.token)) return unavailable(null);
    // A transaction acting for no one: the link is the only key, and app.report_by_link the only door.
    const row = await ctx.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', '', true), set_config('app.org_id', '', true)`);
      return (
        await tx.execute<LinkRow>(
          sql`select available, org_name, project_name, party_name, title, report_kind, audience, language::text as language,
                     period_from::text, period_to::text, content, approved_by_name, (approved_at at time zone 'UTC')::date::text as approved_on
              from app.report_by_link(${input.token})`,
        )
      ).rows[0];
    });
    if (!row) return unavailable(null);
    if (!row.available || !row.report_kind || !row.audience || !row.language || !row.approved_on) return unavailable(row.org_name);
    const organisation = row.org_name ?? '';
    const content = FrozenReportContent.parse(row.content);
    const facts = {
      kind: row.report_kind,
      audience: row.audience,
      language: row.language,
      title: row.title ?? '',
      periodFrom: row.period_from,
      periodTo: row.period_to,
      dated: null,
      preparedBy: null,
      // The page says who approved it in its own sentence, so its lines under the title name no one.
      approvedBy: null,
      approvedOn: null,
      names: { organisation, project: row.project_name ?? '', code: '', client: row.party_name, manager: null, sponsor: null },
    };
    const doc = reportDocument(content, facts, row.language, null);
    const logo = await frozenLogo(ctx.files, content.logo, organisation);
    return {
      available: true as const,
      organisation,
      project: row.project_name ?? '',
      party: row.party_name,
      kind: row.report_kind,
      audience: row.audience,
      language: row.language,
      approvedBy: row.approved_by_name ?? '',
      // On a clock pinned for development and tests, the approval reads as given on the pinned calendar.
      approvedOn: dayOnCalendar(row.approved_on, todayIn('UTC'), todayIn('UTC', ctx.config.ALMODEER_TODAY)),
      versions: doc.versions.map((v) => ({ language: v.language, title: v.title, period: v.period, blocks: v.blocks })),
      logo: logo ? { uri: `data:image/${logo.type};base64,${Buffer.from(logo.data).toString('base64')}`, width: logo.width, height: logo.height } : null,
    };
  }),

  /** A five-minute link to the report's PDF, in one of its languages; null once the live link opens nothing. */
  file: publicProcedure.input(z.object({ token: z.string().max(100), language: z.enum(['en', 'ar']) })).mutation(async ({ ctx, input }) => {
    const live = await linkedReport(ctx.db, input.token, input.language);
    return live ? { url: signReportFile(ctx.config, input.token, input.language) } : null;
  }),
});
