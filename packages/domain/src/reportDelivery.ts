/**
 * Delivering an approved report (docs/reports-and-sponsor.md sections 12.5 to 12.8): what its frozen
 * content holds for its files and its live link page, who it went to, who may read it in the app,
 * which organisation templates suit an export, and the live link's life.
 *
 * The database checks a report's content by its block keys, its figures' values and edited marks,
 * its entries and what was included on purpose (docs/architecture.md section 3.9). The words each
 * block shows, in each of the report's languages, are in the same content, so the approval
 * fingerprint covers them: a file or the live link page is made from this content alone, never from
 * the project's data as it stands now. Names (the organisation, the project, the party, who prepared
 * and approved it) are not part of the fingerprint and are read when the report is shown or exported,
 * as for every outgoing document (docs/living-plans.md section 7).
 */
import { z } from 'zod';
import { isIsoDate } from './contract';
import type { ShareRefusal } from './reports';

const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');
const line = z.string().max(2000);

/** A report's words in each of its languages: English, Arabic, or both. */
export const ReportWords = z.strictObject({ en: z.string().max(20_000).optional(), ar: z.string().max(20_000).optional() });
export type ReportWords = z.infer<typeof ReportWords>;

const minor = z.string().regex(/^-?\d{1,18}$/);

/**
 * The visuals a report may carry, as data with their words in one language. No health ring: the
 * rings count data only the managers read, and appear in no report (decision E30).
 */
export const ReportChartData = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('forecast'),
    title: line,
    alt: line,
    today: isoDate,
    earliest: isoDate,
    likely: isoDate.nullable(),
    latest: isoDate.nullable().optional(),
    contract: isoDate.nullable(),
    words: z.strictObject({ today: line, contract: line.nullable(), likely: line.nullable(), earliest: line, miss: line }),
  }),
  z.strictObject({
    kind: z.literal('budget'),
    title: line,
    alt: line,
    plannedMinor: minor,
    spentMinor: minor,
    earnedMinor: minor,
    forecastMinor: minor.nullable(),
    words: z.strictObject({ spent: line, earned: line, budget: line, forecast: line.nullable(), over: line.nullable() }),
  }),
  z.strictObject({
    kind: z.literal('milestones'),
    title: line,
    alt: line,
    today: isoDate,
    contractDate: isoDate.nullable(),
    milestones: z
      .array(z.strictObject({ id: z.string().max(80), name: line, date: isoDate, done: z.boolean(), late: z.boolean().optional(), key: z.boolean().optional(), dateText: line }))
      .max(60),
    words: z.strictObject({ today: line, contract: line.nullable() }),
  }),
  z.strictObject({
    kind: z.literal('risk_map'),
    title: line,
    alt: line,
    risks: z
      .array(z.strictObject({ id: z.string().max(80), likelihood: z.number().int().min(1).max(5), impact: z.number().int().min(1).max(5), incomplete: z.boolean().optional(), overdue: z.boolean().optional() }))
      .max(200),
    scale: z.union([z.literal(3), z.literal(5)]),
    likelihoodSteps: z.array(line).max(5),
    impactSteps: z.array(line).max(5),
    words: z.strictObject({ likelihood: line, impact: line, incomplete: line, overdue: line }),
  }),
  // The charts of work in sprints (docs/delivery-and-agile.md sections 12 and 17.5), each with its words as plain data.
  z.strictObject({
    kind: z.literal('burndown'),
    title: line,
    alt: line,
    days: z.array(isoDate).max(40),
    after: z.array(isoDate).max(60),
    start: z.number().min(0),
    left: z.array(z.strictObject({ day: isoDate, left: z.number().min(0) })).max(40),
    now: z.number().min(0).nullable(),
    today: isoDate.nullable(),
    added: z.array(z.strictObject({ day: isoDate, amount: z.number().min(0) })).max(40),
    late: z.boolean(),
    words: z.strictObject({
      added: z.array(z.strictObject({ day: isoDate, amount: z.number(), text: line })).max(40),
      values: z.array(z.strictObject({ value: z.number(), text: line })).max(4),
      today: line,
      late: line,
      // The number of each date ("1"), drawn on a tablet; a report made before holds the weekday's initial instead.
      days: z.array(z.strictObject({ day: isoDate, date: line, number: line.optional(), initial: line.optional() })).max(100),
    }),
  }),
  z.strictObject({
    kind: z.literal('velocity'),
    title: line,
    alt: line,
    sprints: z.array(z.strictObject({ number: z.number().int().min(1), planned: z.number().min(0).nullable(), done: z.number().min(0) })).max(6),
    average: z.number().min(0).nullable(),
    words: z.strictObject({
      average: line.nullable(),
      values: z.array(z.strictObject({ value: z.number(), text: line })).max(12),
      sprints: z.array(z.strictObject({ number: z.number().int().min(1), name: line, dates: line })).max(6),
      // "Planned 16" and "Done 13" over the first sprint's bars, and "Planned · Done" under them on a phone.
      named: z
        .strictObject({
          planned: z.array(z.strictObject({ value: z.number(), text: line })).max(6),
          done: z.array(z.strictObject({ value: z.number(), text: line })).max(6),
          key: line,
        })
        .optional(),
    }),
  }),
  z.strictObject({
    kind: z.literal('burnup'),
    title: line,
    alt: line,
    points: z.array(z.strictObject({ day: isoDate, scope: z.number().min(0), done: z.number().min(0), today: z.boolean() })).max(60),
    likely: isoDate.nullable(),
    planned: isoDate.nullable(),
    due: isoDate.nullable(),
    // The sprints' last days on the axis, and their names, the scope at the scope line's end and what was done by today.
    sprints: z.array(z.strictObject({ number: z.number().int().min(1), endsOn: isoDate })).max(60).optional(),
    words: z.strictObject({
      likely: line.nullable(),
      planned: line.nullable(),
      due: line.nullable(),
      late: line,
      today: line,
      scope: line.nullable().optional(),
      done: line.nullable().optional(),
      sprints: z.array(z.strictObject({ number: z.number().int().min(1), name: line })).max(60).optional(),
    }),
  }),
]);
export type ReportChartData = z.infer<typeof ReportChartData>;

/** The template field a part fills, by the names of section 12.6 (the server checks the names). */
const field = z.string().regex(/^[a-z][a-z_]*(\.[a-z_]+)?$/).max(40);

/** One part of a block as it is shown: a paragraph, figures by their keys, a list, a table, or a chart. */
export const ReportContentPart = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('paragraph'), text: ReportWords, field: z.literal('summary').optional() }),
  z.strictObject({ type: z.literal('figures'), keys: z.array(z.string().max(120)).min(1).max(40), field: field.optional() }),
  z.strictObject({ type: z.literal('list'), items: z.array(ReportWords).max(200), field: field.optional() }),
  z.strictObject({ type: z.literal('table'), header: z.array(ReportWords).max(12), rows: z.array(z.array(ReportWords).max(12)).max(200), field: field.optional() }),
  z.strictObject({ type: z.literal('chart'), chart: z.strictObject({ en: ReportChartData.optional(), ar: ReportChartData.optional() }) }),
]);
export type ReportContentPart = z.infer<typeof ReportContentPart>;

/** A block: its key (app.report_block_keys), its heading, and its parts in order. */
export const ReportContentBlock = z.looseObject({
  key: z.string().max(40),
  heading: ReportWords.optional(),
  parts: z.array(ReportContentPart).max(40).default([]),
});
export type ReportContentBlock = z.infer<typeof ReportContentBlock>;

/**
 * A figure as shown: the value the database compares with its row, whether it was edited by hand,
 * and its label and value in words. An edited figure keeps the value Almodeer computed and who edited
 * it, for the note our own side's files carry beside it; its source is an end note in those files.
 */
export const ReportContentFigure = z.looseObject({
  value: z.unknown(),
  edited: z.boolean(),
  label: ReportWords,
  shown: ReportWords,
  computed: ReportWords.nullable().optional(),
  editedBy: z.string().max(200).nullable().optional(),
  source: ReportWords.nullable().optional(),
});
export type ReportContentFigure = z.infer<typeof ReportContentFigure>;

/** The organisation's logo file the report was approved with: replaced logo files are kept, so its files keep using it. */
export const ReportContentLogo = z.strictObject({
  key: z.string().min(1).max(300),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  type: z.enum(['image/png', 'image/jpeg']),
});
export type ReportContentLogo = z.infer<typeof ReportContentLogo>;

/** What a report's content holds that its files, its live link page and its history show. */
export const FrozenReportContent = z.looseObject({
  kind: z.literal('report'),
  /** The title in each language; the document's own title when absent. */
  title: ReportWords.optional(),
  blocks: z.array(ReportContentBlock).max(60),
  figures: z.record(z.string(), ReportContentFigure).default({}),
  /** Template fields worded outside the figures, in each language: the status's sentence with the likely finish, its time and the project manager's note. */
  fields: z.record(z.string(), ReportWords).optional(),
  entries: z.array(z.string()).default([]),
  includedOnPurpose: z.array(z.string()).default([]),
  logo: ReportContentLogo.nullable().optional(),
});
export type FrozenReportContent = z.infer<typeof FrozenReportContent>;

/** A report's languages: English, Arabic, or both side by side. */
export const REPORT_LANGUAGES = ['en', 'ar', 'both'] as const;
export type ReportLanguage = (typeof REPORT_LANGUAGES)[number];

/** The languages a report can be exported in: its own, and each of the two when it is in both. */
export function exportLanguages(language: ReportLanguage): ReportLanguage[] {
  return language === 'both' ? ['en', 'ar', 'both'] : [language];
}

export const REPORT_FORMATS = ['pdf', 'docx', 'pptx'] as const;
export type ReportFormat = (typeof REPORT_FORMATS)[number];

export const TEMPLATE_TYPES = ['docx', 'pptx', 'potx'] as const;
export type TemplateType = (typeof TEMPLATE_TYPES)[number];

/**
 * Whether an organisation template is offered for an export (section 12.7): a Word template for Word,
 * and for PDF, which is printed in Almodeer's layout carrying its branding; a PowerPoint file or
 * template for PowerPoint; and only in the language its fields fill.
 */
export function templateFits(template: { type: TemplateType; language: ReportLanguage }, choice: { format: ReportFormat; language: ReportLanguage }): boolean {
  const formatFits = choice.format === 'pptx' ? template.type !== 'docx' : template.type === 'docx';
  return formatFits && template.language === choice.language;
}

/**
 * The language a template is stored for: both when its fields name English and Arabic, the one they
 * name, or, when none does, the one the person who uploaded it chose.
 */
export function templateLanguage(fields: readonly string[], chosen: 'en' | 'ar'): ReportLanguage {
  const named = (language: 'en' | 'ar') => fields.some((f) => f.endsWith(`.${language}`));
  if (named('en') && named('ar')) return 'both';
  if (named('en')) return 'en';
  if (named('ar')) return 'ar';
  return chosen;
}

/** Who it went to, frozen when the report is marked sent: a name and a party, and their ids when picked from the project. */
export const Recipient = z.strictObject({
  name: z.string().trim().min(1).max(200),
  party: z.string().trim().min(1).max(200),
  personId: z.uuid().optional(),
  partyId: z.uuid().optional(),
});
export type Recipient = z.infer<typeof Recipient>;
export const MAX_RECIPIENTS = 50;

/** Who besides the party addressed may read a sent document in the app, ticked by the project manager. */
export const SHARE_ROLES = ['team', 'sponsor', 'observer'] as const;
export type ShareRole = (typeof SHARE_ROLES)[number];

/** Why a role cannot be ticked (app.report_share_refusals). */
export const SHARE_REFUSAL_REASONS = ['budget', 'internal_entries', 'decisions', 'payments', 'changes', 'needs_from_sponsor'] as const;
export type ShareRefusalReason = (typeof SHARE_REFUSAL_REASONS)[number];

/** A role the database refuses to tick, and why. */
export interface RoleRefusal {
  role: 'team' | 'observer';
  reason: ShareRefusalReason;
}

/** The database's reason as the words name it: what the project manager needs from the sponsor is `pm_needs` there. */
export function refusalWord(reason: ShareRefusalReason): ShareRefusal {
  return reason === 'needs_from_sponsor' ? 'pm_needs' : reason;
}

/** Each tickable role with the reasons, if any, it is refused for. The sponsor reads everything a report can hold. */
export function shareChoices(refusals: readonly RoleRefusal[]): { role: ShareRole; refused: ShareRefusal[] }[] {
  return SHARE_ROLES.map((role) => ({ role, refused: refusals.filter((r) => r.role === role).map((r) => refusalWord(r.reason)) }));
}

/** The live link's life (decision E28): 1 to 90 days, 30 by default. */
export const LIVE_LINK_DAYS = { min: 1, max: 90, standard: 30 } as const;

export function validLinkDays(days: number): boolean {
  return Number.isInteger(days) && days >= LIVE_LINK_DAYS.min && days <= LIVE_LINK_DAYS.max;
}

/** A link's state at a moment: live, past its expiry, or revoked. */
export function liveLinkState(link: { expiresAt: Date; revokedAt: Date | null }, now: Date): 'live' | 'expired' | 'revoked' {
  if (link.revokedAt) return 'revoked';
  return link.expiresAt.getTime() <= now.getTime() ? 'expired' : 'live';
}

const DAY_MS = 86_400_000;
const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY_MS;
const isoOf = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10);

/**
 * The day something happened, on the project's calendar: the real day it happened, moved by as many
 * days as the project's today is from the real one. They are the same day unless the date is pinned
 * for development and tests, where a link made today reads as made on the pinned today.
 */
export function dayOnCalendar(realDay: string, realToday: string, today: string): string {
  return isoOf(dayNumber(realDay) + dayNumber(today) - dayNumber(realToday));
}
