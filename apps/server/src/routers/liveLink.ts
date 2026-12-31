/**
 * The live link page, /r/[token] (docs/reports-and-sponsor.md section 12.8): anyone holding a live
 * link reads what was approved last of the report it was made for, and nothing else in the project. No session
 * is needed: app.report_by_link checks the token against its stored hash, serves the report only
 * while the link has not expired or been revoked and the report is still for the company and the audience
 * the link was made for, counts the open and audits it with ids only, the approval it showed among them. While the report is
 * open again it serves what was approved before, never a draft. An expired, revoked or unknown token
 * gives the organisation's name at most, for "Ask {organisation} for a new one". The page asks for its
 * PDF when somebody wants it (delivery/routes.ts), which is no opening.
 *
 * Opening counts, so it is a mutation, asked once by the page: a read a browser could repeat or keep
 * would count opens nobody made. The token is never logged.
 */
import { dayOnCalendar, FrozenReportContent, outsidePaper, type ReportKind, type ReportLanguage } from '@almodeer/domain';
import { sql } from '@almodeer/db';
import { z } from 'zod';
import type { ReportAudience } from '../exports/reportFields';
import { correctedLine } from '../delivery/corrected';
import { logoIn } from '../delivery/letterhead';
import { frozenLogo } from '../delivery/load';
import { linkedReport, signReportFile } from '../delivery/routes';
import { frozenPaper } from '../exports/paper/versions';
import { languagesOf } from '../reports/content';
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
  content: unknown;
  approved_by_name: string | null;
  /** The days of its approval and of the version it replaces, in the project's time zone, as its files say them. */
  approved_on: string | null;
  replaces_on: string | null;
  time_zone: string | null;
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
                     content, approved_by_name, time_zone, (approved_at at time zone time_zone)::date::text as approved_on, (replaces_at at time zone time_zone)::date::text as replaces_on
              from app.report_by_link(${input.token})`,
        )
      ).rows[0];
    });
    if (!row) return unavailable(null);
    if (!row.available || !row.report_kind || !row.audience || !row.language || !row.approved_on || !row.time_zone) return unavailable(row.org_name);
    // On a clock pinned for development and tests, the approval reads as given on the pinned calendar.
    const realToday = todayIn(row.time_zone);
    const today = todayIn(row.time_zone, ctx.config.ALMODEER_TODAY);
    const approvedOn = dayOnCalendar(row.approved_on, realToday, today);
    const corrected = row.replaces_on ? { on: approvedOn, earlier: dayOnCalendar(row.replaces_on, realToday, today) } : null;
    const organisation = row.org_name ?? '';
    const content = FrozenReportContent.parse(row.content);
    const about = { kind: row.report_kind, audience: row.audience, title: row.title ?? '' };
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
      approvedOn,
      // Whoever holds a link has no way to a record, whomever its report is for; our own side's keeps its notes, as its files do.
      versions: languagesOf(row.language).map((language) => {
        const paper = frozenPaper(row.content, about, language);
        return { language, paper: { ...outsidePaper(paper), notes: about.audience === 'client' ? [] : paper.notes, ...(corrected ? { corrected: correctedLine(language, corrected) } : {}) } };
      }),
      logo: logoIn(logo),
    };
  }),

  /** A five-minute link to the report's PDF, in one of its languages; null once the live link opens nothing. */
  file: publicProcedure.input(z.object({ token: z.string().max(100), language: z.enum(['en', 'ar']) })).mutation(async ({ ctx, input }) => {
    const live = await linkedReport(ctx.db, input.token, input.language);
    return live ? { url: signReportFile(ctx.config, input.token, input.language) } : null;
  }),
});
